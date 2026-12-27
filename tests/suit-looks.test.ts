// The frame's looks (Tim, 2026-12-24; suit-looks.ts): the Ascetic's Headdress shows inside the robot and takes the power suit's
// body (the suit's helmet its head), the Skull Clamp never shows through the robot's or the suit's head, and the crystal mask (a
// Wardrobe head piece) replaces her head on foot, the helmet in the suit and fills the robot's viewport. It is found once, from a
// Psychic Crystal defeat (a chance each, sure by the 14th) or a very rare Wardrobe cache, whichever comes first.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { freshSave, migrateSave } from '../src/types.ts';
import { asceticItem } from '../src/ascetic-headdress.ts';
import { CLAMP_ITEM } from '../src/items.ts';
import { grantSkin, wearSkin, ownsSkin, cacheSkin, openWardrobeCache, ensureCosmetics, cosmetic, COSMETICS } from '../src/cosmetics.ts';
import { frameHeadLook, setHeroHeadInput, robotHeadKey, crystalMaskDefeat, CRYSTAL_MASK_SKIN, CRYSTAL_MASK_DROP, HEAD_KIT } from '../src/suit-looks.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_GAUNT } from '../src/close-view-hero.ts';
import { CLOSE_VIEW_SUIT_HELMET, CLOSE_VIEW_SUIT_PACK_KIT, CLOSE_VIEW_SUIT_KIT, CLOSE_VIEW_HEAD_KITS, HEAD_OVERLAY_TRIANGLES, CLOSE_VIEW_ROBOT_HEADS, CLOSE_VIEW_ROBOT_HEAD_LOOK, CLOSE_VIEW_PLAYER_FORM_MODELS } from '../src/close-view-player-forms.ts';
import { CLOSE_VIEW_CRYSTAL_MASK_HEAD, CRYSTAL_MASK_TRIANGLES } from '../src/crystal-mask-model.ts';
import { CLAMP_HEAD_TRIANGLES } from '../src/skull-clamp-model.ts';
import { MODEL_FLOATS, MODEL_MAX_VERTICES, modelTriangleCount, writeCloseViewModel, writeCloseViewClampHead, writeCloseViewHeroKit } from '../src/close-view-models.ts';
import { createWardrobePose, poseWardrobe, wardrobeArmourRows } from '../src/wardrobe.ts';
import { setWayfarerBody } from '../src/journey-start.ts';
import { createLabFixture } from '../src/proving-ground-labs.ts';
import { Game } from '../src/game.ts';
import { render, drawWayfarerSprite } from '../src/renderer.ts';
import { closeViewPlayerForm } from '../src/close-view-player-presentation.ts';
import { frameState } from '../src/vehicle-gates.ts';

const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
const tris = (k: any[]) => k.reduce((n, p) => n + p.vertices.length / 3, 0);
const journey = (seed = 'SUIT-LOOKS') => { const s: any = freshSave(); s.seed = seed; return s; };
const clamp = () => ({ id: `${CLAMP_ITEM.key}-1`, name: CLAMP_ITEM.name, slot: 'secondary', power: 5 });
const withMask = (s: any) => { grantSkin(s, CRYSTAL_MASK_SKIN); assert.equal(wearSkin(s, 'head', CRYSTAL_MASK_SKIN).ok, true); return s; };
const base = (extra = {}) => ({ nowMs: 100000, reducedMotion: true, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: .4, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, ...extra });
// the hero as close-view.ts poses it for `frame` ('suit' or on foot), through the same input setter
function hero(asset: any, save: any, frame = '') { const st = createHeroPoseState(asset), f = createHeroFrame(asset), I: any = base(); I.powerSuit = frame === 'suit'; setHeroHeadInput(I, save, frame, HERO_GAUNT.bare); assert.ok(sampleCloseViewHero(asset, st, I, f)); return { f, I }; }
const rec = () => { const fills: string[] = [], calls: string[] = []; const ctx: any = new Proxy({ canvas: { width: 390, height: 844 }, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
  { get: (o: any, k: string) => k in o ? o[k] : (...a: any[]) => { calls.push(k); for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${k}: ${a}`); }, set: (o: any, k: string, v: any) => { if (k === 'fillStyle' && typeof v === 'string') fills.push(v); o[k] = v; return true; } }); return { ctx, fills, calls }; };
const SKIN = '#c09a74'; // the Ascetic's gaunt skin (ascetic-headdress.ts ASCETIC_BODY.std)
const CRYSTAL = cosmetic(CRYSTAL_MASK_SKIN)!.std.head;
function inFrame(kind: 'robot' | 'suit', dress: (s: any) => void = () => {}) {
  const { game: g } = createLabFixture({ lab: 'close-view', scenario: 'terrain-ramps', now: 100000 }); g.enemies = []; g.presentation = { effectiveQuality: 'full', reduceMotion: true }; g.save.perception.aperture = 3255; dress(g.save);
  g.save.farArray = { listeners: 3, gate: 3 }; g.save.consumables.submersible = 1; g.save.materials.cinderIron = 10; assert.equal(g.useConsumable('submersible', 100000), true); if (kind === 'suit') assert.equal(g.useConsumable('submersible', 100000), true);
  assert.equal(frameState(g.save), kind); g.save.closeView = false; return g; }
const std = (g: any, now = 100100) => { const r = rec(); render(r.ctx, g, 390, 844, now); return r; };

test('the data: the head kits share one room, the suit kit splits at the neck, the robot looks cost what the robot does', () => {
  assert.equal(HEAD_OVERLAY_TRIANGLES, Math.max(CLAMP_HEAD_TRIANGLES, CRYSTAL_MASK_TRIANGLES, tris(CLOSE_VIEW_SUIT_HELMET)));
  assert.ok(CRYSTAL_MASK_TRIANGLES <= HEAD_OVERLAY_TRIANGLES && HEAD_OVERLAY_TRIANGLES === 77, 'the crystal mask fits the shared head room (77, the helmet\'s): no larger room for it'); // six passes, 2026-12-24
  assert.ok(CLOSE_VIEW_CRYSTAL_MASK_HEAD.every((p: any) => p.node === 3) && CLOSE_VIEW_SUIT_HELMET.every((p: any) => p.node === 3) && CLOSE_VIEW_SUIT_PACK_KIT.every((p: any) => p.node !== 3));
  assert.equal(CLOSE_VIEW_SUIT_HELMET.length + CLOSE_VIEW_SUIT_PACK_KIT.length, CLOSE_VIEW_SUIT_KIT.length, 'helmet and pack are the suit kit');
  assert.deepEqual(Object.keys(CLOSE_VIEW_HEAD_KITS), ['clamp', 'crystalMask', 'helmet', 'antlerCrest', 'bloomhead']); // (the crafted head pieces, 2026-12-27: head-pieces.ts, boss-skins.test.ts) assert.deepEqual(Object.values(HEAD_KIT), ['', 'clamp', 'crystalMask', 'helmet']);
  // the crystal encloses the head (x ±.152, y 1.944..2.325, z -.18..2.32): its body spans past it on every side
  const v = CLOSE_VIEW_CRYSTAL_MASK_HEAD.flatMap((p: any) => p.vertices), span = (k: number) => [Math.min(...v.map((q: any) => q[k])), Math.max(...v.map((q: any) => q[k]))];
  assert.ok(span(0)[0] < -.152 && span(0)[1] > .152 && span(1)[0] < 1.944 && span(1)[1] > 2.325 && span(2)[0] < -.18 && span(2)[1] > .232, JSON.stringify([span(0), span(1), span(2)]));
  // the cast (Tim's brief): no literal eyes or mouth; the crest rises up and back, higher than the crown, and is not mirrored
  assert.ok(!CLOSE_VIEW_CRYSTAL_MASK_HEAD.some((p: any) => p.role === 'eyes'), 'no eyes: the face is planes');
  const crest = CLOSE_VIEW_CRYSTAL_MASK_HEAD.filter((p: any) => /shard|glint/.test(p.role)).flatMap((p: any) => p.vertices), top = Math.max(...crest.map((q: any) => q[1]));
  assert.ok(top > 2.55 && top < 2.75, `the crest a decent way up, not too far (${top})`); const tip = crest.find((q: any) => q[1] === top); assert.ok(tip[2] < -.1, 'swept back');
  const shell = CLOSE_VIEW_CRYSTAL_MASK_HEAD.filter((p: any) => !/shard|glint/.test(p.role)).flatMap((p: any) => p.vertices), deepest = Math.min(...shell.map((q: any) => q[2]));
  assert.ok(deepest > -.28 && deepest < -.2, `the back close to the skull, still over her hair (${deepest})`); // Tim, 2026-12-24: "brought in... more svelte"
  const xs = crest.map((q: any) => q[0]); assert.ok(Math.abs(Math.max(...xs) + Math.min(...xs)) > .03, 'asymmetric');
  assert.deepEqual(Object.keys(CLOSE_VIEW_PLAYER_FORM_MODELS), ['playerIronFists', 'playerRobot', 'playerPowerSuit', 'playerEmberForm'], 'the form keys unchanged');
  for (const head of Object.keys(CLOSE_VIEW_ROBOT_HEADS)) { assert.equal(modelTriangleCount(`playerRobot:~${head}`), modelTriangleCount('playerRobot'));
    for (const p of ['melee', 'emitter', 'hammer']) assert.equal(modelTriangleCount(`playerRobot:${p}~${head}`), modelTriangleCount(`playerRobot:${p}`)); }
  assert.equal(robotHeadKey('playerRobot', 'crystal'), 'playerRobot:~crystal'); assert.equal(robotHeadKey('playerRobot:emitter', 'ascetic'), 'playerRobot:emitter~ascetic');
  assert.equal(robotHeadKey('playerRobot:emitter', ''), 'playerRobot:emitter'); assert.equal(robotHeadKey('playerPowerSuit', 'crystal'), 'playerPowerSuit');
  // the skin: a head piece, very rare, in the caches' pool
  const c = cosmetic(CRYSTAL_MASK_SKIN)!; assert.equal(c.type, 'head'); assert.equal(c.rarity, 'veryRare'); assert.ok(COSMETICS.includes(c));
  assert.equal(CRYSTAL_MASK_DROP.chance, .07); assert.equal(CRYSTAL_MASK_DROP.pity, 14);
});

test('the robot with the Headdress: the robot draws as before; she is gaunt in its glass (Standard View) and the gold mask fills its viewport (Close View)', () => {
  const s = journey(); s.equipment.primary = asceticItem(s, 0);
  const L = frameHeadLook(s, 'robot'); assert.equal(L.robotHead, 'ascetic'); assert.equal(L.head, ''); assert.ok(L.std?.ascetic, 'the Headdress\'s body inside');
  const g = inFrame('robot', (q) => { q.equipment.primary = asceticItem(q, 0); });
  const r = std(g); assert.ok(r.fills.includes(SKIN), 'her gaunt skin through the glass');
  const plain = std(inFrame('robot')); assert.ok(!plain.fills.includes(SKIN), 'not without it');
  // Close View: the viewport variant (the robot's own triangles), gold where the glass was
  const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS), n = writeCloseViewModel(out, 0, { kind: 'playerRobot:~ascetic', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, reduceMotion: true }), A = CLOSE_VIEW_ROBOT_HEAD_LOOK.ascetic;
  let gold = 0; for (let i = 0; i < n; i += MODEL_FLOATS) if (Math.abs(out[i + 6] - (A.gold >> 16) / 255) < .02 && Math.abs(out[i + 7] - ((A.gold >> 8) & 255) / 255) < .02) gold++; assert.ok(gold >= 12, `${gold} gold vertices`);
  // the Wardrobe's robot preview takes the same model
  const st = createWardrobePose(male); assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true, form: { kind: 'playerRobot', scale: 1.12 } })); assert.match(st.native, /^playerRobot:.*~ascetic$/);
});

test('the suit with the Headdress: the gaunt body and its rags, the suit\'s helmet for a head; without it the suit as before', () => {
  for (const [asset, body] of [[male, 'male'], [female, 'female']] as const) {
    const s = journey(); setWayfarerBody(s, body); s.equipment.primary = asceticItem(s, 0);
    const L = frameHeadLook(s, 'suit'); assert.equal(L.suit, false); assert.equal(L.head, 'helmet'); assert.equal(L.bodyKit, body === 'female' ? 'asceticFBare' : 'asceticBare'); assert.equal(L.bare, true);
    const { f, I } = hero(asset, s, 'suit'); assert.equal(I.powerSuit, false, 'the suit\'s armour is not drawn'); assert.equal(f.powerSuit, false); assert.equal(f.suitVertexCount, 0);
    assert.equal(f.kitSet, L.bodyKit, 'the Headdress\'s body and rags, its mask left off'); assert.equal(f.bodyShade, HERO_GAUNT.bare, 'gaunt skin');
    assert.equal(f.headKit, 'helmet'); assert.equal(f.headVertexCount, tris(CLOSE_VIEW_SUIT_HELMET) * 3);
    // gaunt: the body is the Headdress's own fit (thinner than the suit's)
    const plain = journey(); setWayfarerBody(plain, body); const p = hero(asset, plain, 'suit'); assert.equal(p.f.powerSuit, true); assert.equal(p.f.kitSet, 'suit'); assert.equal(p.f.headKit, ''); assert.equal(p.f.bodyShade, 0);
    let moved = 0; for (let i = 0; i < f.positionsNormals.length; i += 6) if (Math.abs(f.positionsNormals[i] - p.f.positionsNormals[i]) > 1e-4) moved++; assert.ok(moved > 100, 'the gaunt fit');
    // the kit and the head write whole
    const buf = new Float32Array(400000), o1 = writeCloseViewHeroKit(buf, 0, { alpha: 1 }, f), o2 = writeCloseViewClampHead(buf, o1, { alpha: 1 }, f); assert.ok(o1 > 0); assert.equal(o2 - o1, tris(CLOSE_VIEW_SUIT_HELMET) * 3 * MODEL_FLOATS);
  }
  // Standard View: her sprite (the gaunt skin) under a helmet, not the suit's drawing
  const g = inFrame('suit', (q) => { q.equipment.primary = asceticItem(q, 0); }), r = std(g); assert.ok(r.fills.includes(SKIN), 'the gaunt body');
  assert.ok(r.fills.includes('#9cc6d455'), 'the helmet\'s visor over her head (suit-looks-view.ts)');
  const plain = std(inFrame('suit')); assert.ok(!plain.fills.includes(SKIN), 'the suit as before');
});

test('the Skull Clamp never shows through the robot\'s head or the suit\'s helmet', () => {
  const s = journey(); s.equipment.secondary = clamp();
  assert.equal(frameHeadLook(s, '').head, 'clamp', 'on foot it is worn');
  assert.equal(frameHeadLook(s, 'robot').head, ''); assert.equal(frameHeadLook(s, 'robot').robotHead, '');
  const L = frameHeadLook(s, 'suit'); assert.equal(L.head, ''); assert.equal(L.suit, true);
  const { f } = hero(male, s, 'suit'); assert.equal(f.headKit, '', 'no Clamp on the suit'); assert.equal(f.clampEyeReady, false, 'no beams from its eyes'); assert.equal(f.kitSet, 'suit', 'the helmet shows');
  const foot = hero(male, s, ''); assert.equal(foot.f.headKit, 'clamp');
  // with the Headdress too: the suit's helmet on the gaunt body, still no Clamp
  s.equipment.primary = asceticItem(s, 0); const h = hero(male, s, 'suit'); assert.equal(h.f.headKit, 'helmet'); assert.equal(h.f.clampEyeReady, false);
  // Standard View: no Clamp drawn in either frame (its glass colour never set)
  for (const kind of ['robot', 'suit'] as const) { const r = std(inFrame(kind, (q) => { q.equipment.secondary = clamp(); })); assert.ok(!r.fills.includes('#8fe3ff'), `${kind}: the Clamp hidden`); }
});

test('the crystal mask: her head on foot, the helmet\'s place in the suit (with or without the Headdress), the robot\'s viewport', () => {
  const s = withMask(journey());
  assert.equal(frameHeadLook(s, '').head, 'crystalMask');
  const foot = hero(male, s, ''); assert.equal(foot.f.headKit, 'crystalMask'); assert.equal(foot.f.headVertexCount, CRYSTAL_MASK_TRIANGLES * 3); assert.equal(foot.f.kitSet, 'standard');
  const fem = hero(female, s, ''); assert.equal(fem.f.headVertexCount, CRYSTAL_MASK_TRIANGLES * 3, 'her head too');
  const suit = hero(male, s, 'suit'); assert.equal(suit.f.powerSuit, true, 'the suit'); assert.equal(suit.f.kitSet, 'suitPack', 'its pack, not its helmet'); assert.equal(suit.f.headKit, 'crystalMask');
  const buf = new Float32Array(400000), o = writeCloseViewHeroKit(buf, 0, { alpha: 1 }, suit.f); assert.equal(o, tris(CLOSE_VIEW_SUIT_PACK_KIT) * 3 * MODEL_FLOATS); assert.equal(writeCloseViewClampHead(buf, o, { alpha: 1 }, suit.f) - o, CRYSTAL_MASK_TRIANGLES * 3 * MODEL_FLOATS);
  s.equipment.primary = asceticItem(s, 0); const gaunt = hero(male, s, 'suit'); assert.equal(gaunt.f.powerSuit, false); assert.equal(gaunt.f.kitSet, 'asceticBare'); assert.equal(gaunt.f.headKit, 'crystalMask', 'the crystal over the gaunt body');
  const onFoot = hero(male, s, ''); assert.equal(onFoot.f.kitSet, 'asceticBare', 'the gold mask left off under it'); assert.equal(onFoot.f.headKit, 'crystalMask');
  assert.equal(frameHeadLook(s, 'robot').robotHead, 'crystal', 'the crystal over the Headdress in the robot too');
  // the Skull Clamp worn as well: the crystal mask wins everywhere (Tim, 2026-12-24: the piece you choose takes priority)
  s.equipment.secondary = clamp(); assert.equal(frameHeadLook(s, '').head, 'crystalMask'); assert.equal(hero(male, s, '').f.headKit, 'crystalMask'); assert.equal(hero(male, s, '').f.clampEyeReady, false, 'no Clamp beams from under it'); assert.equal(frameHeadLook(s, 'suit').head, 'crystalMask');
  // the robot: its viewport a faceted crystal, in the robot's own triangles
  const out = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS), n = writeCloseViewModel(out, 0, { kind: 'playerRobot:~crystal', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, reduceMotion: true }), C = CLOSE_VIEW_ROBOT_HEAD_LOOK.crystal;
  let pale = 0, tip = -Infinity; for (let i = 0; i < n; i += MODEL_FLOATS) if (Math.abs(out[i + 6] - (C.pale >> 16) / 255) < .02 && Math.abs(out[i + 8] - (C.pale & 255) / 255) < .02) { pale++; tip = Math.max(tip, out[i]); } const old = new Float32Array(MODEL_MAX_VERTICES * MODEL_FLOATS), m = writeCloseViewModel(old, 0, { kind: 'playerRobot', x: 0, y: 0, z: 0, yaw: 0, phase: 0, pace: 0, pose: 'idle', amount: 0, reduceMotion: true }); let front = -Infinity; for (let i = 0; i < m; i += MODEL_FLOATS) front = Math.max(front, old[i]);
  assert.equal(n, m, 'the same triangles'); assert.ok(pale >= 12); assert.ok(tip > front + .03, `pushed out past the old glass (${tip} > ${front})`);
  // Standard View: the crystal over her sprite's head on foot, over the helmet in the suit, through the robot's glass
  const foot2 = rec(); drawWayfarerSprite(foot2.ctx, withMask(journey()), 40, 1, 1, false); assert.ok(foot2.fills.includes(CRYSTAL.pale), 'on foot');
  { const q = withMask(journey()); q.equipment.secondary = clamp(); const r = rec(); drawWayfarerSprite(r.ctx, q, 40, 1, 1, false); assert.ok(r.fills.includes(CRYSTAL.pale), 'the mask over the Clamp'); assert.ok(!r.fills.includes('#8fe3ff'), 'no Clamp glass under it'); }
  for (const kind of ['robot', 'suit'] as const) { const r = std(inFrame(kind, (q) => { withMask(q); })); assert.ok(r.fills.includes(CRYSTAL.pale), `${kind}: the crystal`); }
  const none = std(inFrame('suit')); assert.ok(!none.fills.includes(CRYSTAL.pale), 'not without it');
  // the Wardrobe: a Head row, its one piece locked until found
  const w = journey(); assert.deepEqual(wardrobeArmourRows(w).find((r: any) => r.type === 'head')!.skins.filter((k: any) => !k.craft).map((k: any) => k.name), ['?'], 'a mystery until found');
  grantSkin(w, CRYSTAL_MASK_SKIN); assert.deepEqual(wardrobeArmourRows(w).find((r: any) => r.type === 'head')!.skins.filter((k: any) => !k.craft).map((k: any) => k.name), ['Crystal mask']); // (the crafted head pieces are listed with their Make button)
  const st = createWardrobePose(male); assert.ok(poseWardrobe(st, withMask(journey()), { nowMs: 500, reducedMotion: true })); assert.equal(st.frame.headKit, 'crystalMask'); assert.match(st.heldKey, /crystalMask$/);
  assert.ok(poseWardrobe(st, withMask(journey()), { nowMs: 500, reducedMotion: true, form: { kind: 'playerRobot', scale: 1.12 } })); assert.match(st.native, /~crystal$/);
});

test('the unlock: each Psychic Crystal defeat rolls (7%), the 14th is sure; a cache may give it instead; never twice', () => {
  // the pity: some journey's first thirteen rolls all miss; the 14th gives it
  let pity = null; for (let i = 0; i < 400 && !pity; i++) { const s = journey(`PITY${i}`); let r: any; for (let k = 0; k < 14; k++) { r = crystalMaskDefeat(s); if (r.granted) break; } if (r.n === 14) pity = s; }
  assert.ok(pity, 'a journey that needs the pity'); assert.equal(pity.wayfarer.cosmetics.maskRolls, 14); assert.ok(ownsSkin(pity, CRYSTAL_MASK_SKIN));
  // how often: by the 14th always; most journeys about the 10th or before
  let early = 0, sum = 0; for (let i = 0; i < 300; i++) { const s = journey(`RATE${i}`); let r: any; do r = crystalMaskDefeat(s); while (!r.granted); assert.ok(r.n <= 14); sum += r.n; if (r.n <= 10) early++; }
  assert.ok(early > 120 && early < 210, `${early} of 300 by the 10th`); assert.ok(sum / 300 > 7 && sum / 300 < 11, `mean ${sum / 300}`);
  // once owned, nothing more: no roll counted, no grant
  const own = journey('ONCE'); let r: any; do r = crystalMaskDefeat(own); while (!r.granted); const n = own.wayfarer.cosmetics.maskRolls; assert.equal(crystalMaskDefeat(own), null); assert.equal(own.wayfarer.cosmetics.maskRolls, n);
  assert.equal(own.wayfarer.cosmetics.owned.filter((id: string) => id === CRYSTAL_MASK_SKIN).length, 1);
  // the cache route first: a very rare cache that opens to it; then the Crystal gives nothing, and no cache gives it again
  let site = ''; const c = journey('CACHE'); for (let i = 0; i < 200 && !site; i++) if (cacheSkin(c, `world:${i},9`, 'veryRare')?.id === CRYSTAL_MASK_SKIN) site = `world:${i},9`;
  assert.ok(site); const opened = openWardrobeCache(c, { kind: 'wardrobeCache', site, rarity: 'veryRare' }); assert.equal(opened.skin.id, CRYSTAL_MASK_SKIN); assert.match(opened.message, /Crystal mask/);
  assert.equal(crystalMaskDefeat(c), null, 'the Crystal gives it no more'); assert.equal(c.wayfarer.cosmetics.maskRolls, undefined, 'and nothing was rolled');
  for (let i = 0; i < 60; i++) assert.notEqual(cacheSkin(c, `x${i}`, 'veryRare')?.id, CRYSTAL_MASK_SKIN, 'no cache holds it twice');
  // through the game: the Psychic Crystal's fall rolls once (a world beast's own fall), and says so when it gives it
  const { game: g } = createLabFixture({ lab: 'close-view', scenario: 'terrain-ramps', now: 100000 }); g.enemies = []; g.save.seed = pity.seed;
  for (let k = 1; k <= 14; k++) { const e: any = { id: `pc${k}`, kind: 'psychicCrystal', worldBeast: 'psychicCrystal', hp: 0, maxHp: 100, x: g.player.x + 2, y: g.player.y, dead: true }; g.enemies.push(e); g.message = ''; g.defeatEnemy(e);
    assert.equal(g.save.wayfarer.cosmetics.maskRolls, k); assert.equal(ownsSkin(g.save, CRYSTAL_MASK_SKIN), k === 14); if (k === 14) assert.ok(g.questNotices.some((q: any) => q.title === 'CRYSTAL MASK'), 'said when it is given'); }
  const e: any = { id: 'pc15', kind: 'psychicCrystal', worldBeast: 'psychicCrystal', hp: 0, maxHp: 100, x: g.player.x + 2, y: g.player.y, dead: true }; g.enemies.push(e); g.questNotices = []; g.defeatEnemy(e);
  assert.equal(g.save.wayfarer.cosmetics.maskRolls, 14, 'the 15th rolls nothing'); assert.ok(!g.questNotices.some((q: any) => q.title === 'CRYSTAL MASK'));
  const other: any = { id: 'vw', kind: 'voidWalker', worldBeast: 'voidWalker', hp: 0, maxHp: 100, x: g.player.x + 2, y: g.player.y, dead: true }, fresh = createLabFixture({ lab: 'close-view', scenario: 'terrain-ramps', now: 100000 }).game; fresh.enemies = [other]; fresh.defeatEnemy(other);
  assert.equal(fresh.save.wayfarer?.cosmetics?.maskRolls, undefined, 'another beast rolls nothing');
});

test('saves: additive at schema 14, normalised, and an exact resume keeps the frame, the rolls and the looks', () => {
  const s = journey('RESUME'); crystalMaskDefeat(s); crystalMaskDefeat(s); assert.equal(s.wayfarer.cosmetics.maskRolls, 2);
  const back = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(back.version, 14); assert.equal(back.wayfarer.cosmetics.maskRolls, 2);
  for (const bad of [-3, 'x', null, 0, NaN]) { const q = journey(); ensureCosmetics(q, true); q.wayfarer.cosmetics.maskRolls = bad; assert.equal(migrateSave(JSON.parse(JSON.stringify(q))).wayfarer.cosmetics.maskRolls, undefined, `${bad} dropped`); }
  const fresh = journey(); assert.equal(fresh.wayfarer?.cosmetics, undefined, 'nothing stored until the first find or roll');
  const kept = journey(); ensureCosmetics(kept, true); kept.wayfarer.cosmetics.someday = { x: 1 }; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(kept))).wayfarer.cosmetics.someday, { x: 1 }, 'unknown fields kept');
  // in the suit with the Headdress and the mask, through a snapshot and a reload: the same frame and the same look
  const g = inFrame('suit', (q) => { q.equipment.primary = asceticItem(q, 0); withMask(q); q.wayfarer.cosmetics.maskRolls = 3; });
  const before = JSON.stringify(frameHeadLook(g.save, 'suit')); g.exportSnapshot(100200);
  const saved = migrateSave(JSON.parse(JSON.stringify(g.save))), h: any = new Game(saved, 100300);
  assert.equal(frameState(h.save), 'suit'); assert.equal(closeViewPlayerForm(h)?.kind, 'playerPowerSuit'); assert.equal(JSON.stringify(frameHeadLook(h.save, 'suit')), before); assert.equal(h.save.wayfarer.cosmetics.maskRolls, 3);
  assert.equal(h.save.wayfarer.cosmetics.worn.head, CRYSTAL_MASK_SKIN);
});

// A plain PNG reader (8-bit RGB, not interlaced: the hero's head texture), for the hair test below.
function readPng(buf: Buffer) { let o = 8, w = 0, h = 0; const idat: Buffer[] = [];
  while (o < buf.length) { const n = buf.readUInt32BE(o), t = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert.equal(d[8], 8); assert.equal(d[9], 2); assert.equal(d[12], 0); } else if (t === 'IDAT') idat.push(d); o += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = 3, stride = w * bpp, px = new Uint8Array(w * h * bpp);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0; let v = row[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + x] = v & 255; } }
  return { w, h, at: (u: number, v: number) => { const i = (Math.floor(v * h) * w + Math.floor(u * w)) * 3; return [px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]; } }; }

test('her hair stays white with the Headdress: Close View keeps the head layer\'s white texels, Standard View draws white hair and her braid', async () => {
  const { HERO_FRAGMENT_BODY, asceticHairTexel, HERO_ASCETIC_SKIN } = await import('../src/close-view-hero-gl.ts');
  const { HERO_BRAID } = await import('../src/close-view-hero.ts');
  // the shader: under the Headdress (u_body 3) and its bare head (6: the Clamp, the crystal mask, the suit's helmet) her hair is the source's own
  assert.match(HERO_FRAGMENT_BODY, /bool asceticHair\(vec3 c\)/);
  assert.match(HERO_FRAGMENT_BODY, /\(v_layer==1\|\|v_class==0\)\?\(asceticHair\(c\)\?c:asceticHeadSkin\(\)\)/, 'u_body 6: hair kept, the rest of the head skin');
  assert.match(HERO_FRAGMENT_BODY, /if\(u_body>2\.5\) return v_class!=4&&\(v_layer==1\|\|v_class==0\)&&asceticHair\(c\)\?c:/, 'u_body 3: hair kept, the rest gold');
  // the rule on the real head texture: her braid's texels are hair; the mask's pale panels and the leather hood are not
  const T = readPng(fs.readFileSync(new URL('../assets/wayfarer/cleric-head.png', import.meta.url)));
  for (const [u, v] of HERO_BRAID.hair) assert.ok(asceticHairTexel(T.at(u, v)), `braid texel ${u},${v}: ${T.at(u, v)}`);
  let hair = 0, n = 0; for (let y = 60; y < 160; y += 4) for (let x = 280; x < 340; x += 4) { n++; if (asceticHairTexel(T.at(x / 1024, y / 1024))) hair++; } assert.ok(hair / n > .9, `a lock of hair: ${hair}/${n}`);
  for (const [x0, y0, x1, y1, what] of [[120, 250, 200, 360, 'mask panel'], [680, 400, 760, 540, 'mask panel'], [400, 440, 600, 560, 'hood leather']] as const) { let k = 0, m = 0; for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) { m++; if (asceticHairTexel(T.at(x / 1024, y / 1024))) k++; } assert.ok(k / m < .05, `${what}: ${k}/${m}`); }
  assert.ok(HERO_ASCETIC_SKIN.hair.sat > 0 && HERO_ASCETIC_SKIN.hair.sat < .11, 'grey hair, never the greener mask');
  // Standard View: the white hair round the gold mask (and from behind), on the bare head under the Clamp, and her braid
  const HAIR = '#d8d4c8', BRAID = '#e6e3da';
  for (const body of ['male', 'female']) for (const facing of ['down', 'up', 'left']) {
    const s = journey(); setWayfarerBody(s, body); s.equipment.primary = asceticItem(s, 0); const r = rec(); drawWayfarerSprite(r.ctx, s, 40, 1, 1, false, facing);
    assert.ok(r.fills.includes(HAIR), `${body} ${facing}: white hair`); assert.equal(r.fills.includes(BRAID), body === 'female', `${body} ${facing}: her braid`);
    s.equipment.secondary = clamp(); const b = rec(); drawWayfarerSprite(b.ctx, s, 40, 1, 1, false, facing); assert.ok(b.fills.includes(HAIR), `${body} ${facing}: white hair under the Clamp`); }
  // in the robot's glass and on the gaunt body in the suit (under the helmet her braid still hangs)
  const robot = std(inFrame('robot', (q) => { setWayfarerBody(q, 'female'); q.equipment.primary = asceticItem(q, 0); })); assert.ok(robot.fills.includes(HAIR) && robot.fills.includes(BRAID), 'in the robot');
  const suit = std(inFrame('suit', (q) => { setWayfarerBody(q, 'female'); q.equipment.primary = asceticItem(q, 0); })); assert.ok(suit.fills.includes(BRAID), 'in the suit');
});

// Tim, 2026-12-27: the power suit worn with the Ascetic's Headdress keeps its classic dome exactly, in both views; the suit on its
// own wears the smaller skull-shaped helmet (SUIT_HELMET_LOOK). These hashes are of the classic helmet as it was before that change.
test('the power suit\'s helmets: the Headdress combination pinned to the classic dome, the suit alone in the skull helmet', async () => {
  const { CLOSE_VIEW_SUIT_HELMETS, SUIT_HELMET_LOOK, SUIT_SKULL_HELMET } = await import('../src/close-view-player-forms.ts');
  const { drawHeadLookStd, SUIT_SKULL_STD } = await import('../src/suit-looks-view.ts');
  const h = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x; };
  assert.deepEqual(SUIT_HELMET_LOOK, { plain: 'skull', headdress: 'classic' });
  assert.equal(CLOSE_VIEW_SUIT_HELMET, CLOSE_VIEW_SUIT_HELMETS.classic);
  assert.equal(h(JSON.stringify(CLOSE_VIEW_SUIT_HELMET.map((p: any) => [p.node, p.color, p.glow, p.vertices.map((v: any) => v.map((n: number) => +n.toFixed(5)))]))), 852118569, 'Close View: the classic dome, unchanged');
  const log: string[] = [], rec: any = new Proxy({}, { get: (_t, k) => k === 'createLinearGradient' ? (...a: any[]) => { log.push('grad' + a.map((n) => +(+n).toFixed(3)).join(',')); return { addColorStop: (o: number, c: string) => log.push('stop' + o + c) }; } : typeof k === 'string' && ['fillStyle', 'strokeStyle', 'lineWidth'].includes(k) ? undefined : (...a: any[]) => log.push(String(k) + a.map((n) => typeof n === 'number' ? +n.toFixed(3) : typeof n).join(',')),
    set: (_t, k, v) => { log.push(String(k) + '=' + (typeof v === 'object' ? 'obj' : typeof v === 'number' ? +v.toFixed(3) : v)); return true; } });
  for (const facing of ['down', 'up', 'left', 'right']) drawHeadLookStd(rec, (a: number, b: number) => [100 + a * 40, 100 + b * 40], 40, [-.2, -.5, .4, .45], facing, 'helmet', null);
  assert.equal(h(log.join('|')), 3050836190, 'Standard View: the Headdress combination\'s helmet draws exactly as before');
  // the suit alone: the skull helmet in its kit, the same four parts and room, the pack after it
  const skull = CLOSE_VIEW_SUIT_HELMETS.skull;
  assert.deepEqual(CLOSE_VIEW_SUIT_KIT.filter((p: any) => p.node === 3), [...skull]);
  assert.equal(skull.length, CLOSE_VIEW_SUIT_HELMET.length); assert.ok(tris(skull) <= HEAD_OVERLAY_TRIANGLES);
  const ext = (k: any[], ax: number) => { let lo = 9, hi = -9; for (const p of k) for (const v of p.vertices) { lo = Math.min(lo, v[ax]); hi = Math.max(hi, v[ax]); } return [lo, hi]; };
  const [sx0, sx1] = ext(skull, 0), [cx0, cx1] = ext(CLOSE_VIEW_SUIT_HELMET, 0), [sz0, sz1] = ext(skull, 2), [cz0, cz1] = ext(CLOSE_VIEW_SUIT_HELMET, 2);
  assert.ok(sx1 - sx0 < cx1 - cx0 && sz1 - sz0 < cz1 - cz0, 'smaller than the dome'); assert.ok(sx1 >= .153 && sz1 >= .155 && sz0 <= -.277, 'still round the head as drawn');
  assert.ok(SUIT_SKULL_HELMET.rings.length === 4 && SUIT_SKULL_STD.front.path.length === 5);
});
