// The boss helmets (Tim, 2026-12-27: "We can add all the cosmetics that you mentioned"): six Wardrobe head pieces made from a beast's
// material (the Void Mask, the Hoop Halo, the Belfry Cowl, the Crown of Ribbons, the Facet Helm, the Mothwing Veil); the Hitchcrown,
// the Void Walker and the Ashen Moth now leave a material on every kill; the two of the older monsters open only past a far town
// (cosmetic-gate.ts far1000); both views, both bodies, in the shared head room; their motion picked by frame, held still under
// Reduced Motion. Presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { cosmetic, COSMETICS, COSMETIC_HELMETS, grantSkin, wearSkin, wornSkin, ownsSkin, skinsForType, grantAllCosmetics, headOverGear, setHeadOverGear } from '../src/cosmetics.ts';
import { BOSS_HELMET_IDS, BOSS_HELMETS, BOSS_HELMET_RECIPES, HELMET_MATERIALS, BOSS_HELMET_MOTION } from '../src/boss-helmet-looks.ts';
import { BOSS_HELMET_HEAD_KITS, BOSS_HELMET_HEAD_PARTS, HEAD_ROOM, helmetFrameKit, bossHelmetTriangles, isBossHelmetKit } from '../src/boss-helmet-kits.ts';
import { helmetMaterialDrop, helmetBeastOf, craftHelmet, canCraftHelmet, helmetRecipeMissing, helmetGateShut } from '../src/boss-helmets.ts';
import { cosmeticGateOpen, COSMETIC_GATES } from '../src/cosmetic-gate.ts';
import { hamletSection } from '../src/settlements.ts';
import { frameHeadLook, setHeroHeadInput, robotHeadKey } from '../src/suit-looks.ts';
import { asceticItem } from '../src/ascetic-headdress.ts';
import { CLAMP_ITEM } from '../src/items.ts';
import { HEAD_OVERLAY_TRIANGLES } from '../src/close-view-player-forms.ts';
import { decodeCloseViewHero, closeViewHeroBodyAsset, createHeroPoseState, createHeroFrame, sampleCloseViewHero, HERO_GAUNT } from '../src/close-view-hero.ts';
import { MODEL_FLOATS, writeCloseViewClampHead, modelTriangleCount } from '../src/close-view-models.ts';
import { drawWayfarerSprite } from '../src/renderer.ts';
import { wardrobeArmourRows } from '../src/wardrobe.ts';
import { MATERIAL_WORDS } from '../src/menu-shell.ts';

const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const fresh = (body = 'male') => { const s: any = freshSave(); s.seed = 'BOSS-HELMETS'; s.wayfarer = { ...s.wayfarer, body }; return s; };
const SKINS = BOSS_HELMET_IDS.map((id) => BOSS_HELMETS[id].skin);
const wear = (s: any, id: string) => { grantSkin(s, BOSS_HELMETS[id].skin); assert.equal(wearSkin(s, 'head', BOSS_HELMETS[id].skin).ok, true); return s; };
const tris = (k: any[]) => k.reduce((n, p) => n + p.vertices.length / 3, 0);
// a journey that has stood in a town past section 1000 (the far1000 gate's own reading: save.explored and settlements.ts)
function farTown(s: any) { for (let rx = 1001; rx < 1400; rx++) if (hamletSection(s.seed, rx, 0)) { s.explored = { ...(s.explored || {}), [`${rx},0`]: { seen: true } }; return s; } throw new Error('no hamlet found'); }

test('the six helmets are head pieces made at the Wardrobe, never found in a cache; two of the older monsters are gated far1000', () => {
  assert.equal(COSMETIC_HELMETS.length, 7); // 2026-12-28: the Kitefather's Spinner's Lantern (tests/kite-spider.test.ts)
  for (const id of BOSS_HELMET_IDS) { const H = BOSS_HELMETS[id], c = cosmetic(H.skin)!;
    assert.equal(c.type, 'head'); assert.equal(c.rarity, 'crafted'); assert.equal(c.close.head, H.kit); assert.ok(c.std.head, 'a Standard View look');
    assert.ok(!COSMETICS.includes(c), 'not in the caches\' pool'); assert.ok(skinsForType('head').includes(c));
    assert.ok(BOSS_HELMET_RECIPES[H.skin], 'a recipe'); }
  assert.deepEqual(BOSS_HELMET_IDS.filter((id) => BOSS_HELMETS[id].gate), ['voidMask', 'mothVeil'], 'only the older monsters\' helmets wait for the far town');
  for (const id of BOSS_HELMET_IDS) if (BOSS_HELMETS[id].gate) assert.ok(COSMETIC_GATES[BOSS_HELMETS[id].gate]);
  // every recipe names materials the Pack knows
  for (const R of Object.values(BOSS_HELMET_RECIPES)) for (const k of Object.keys(R)) assert.ok(MATERIAL_WORDS[k], k);
  // the Proving Ground's hook owns them too
  const s = grantAllCosmetics(fresh()); for (const k of SKINS) assert.ok(ownsSkin(s, k));
});

test('the Hitchcrown, the Void Walker and the Ashen Moth leave their material on every kill; summons, the unrewarded and a second count pay nothing', () => {
  const s = fresh();
  assert.equal(helmetBeastOf({ kind: 'hitchcrown', hitchcrown: true }), 'hitchcrown'); assert.equal(helmetBeastOf({ kind: 'voidWalker', worldBeast: 'voidWalker' }), 'voidWalker');
  assert.equal(helmetBeastOf({ kind: 'voidWalker', worldBeast: 'voidWalker', astralCompanionOf: 'x' }), '', 'an astral companion is not the beast');
  assert.equal(helmetBeastOf({ kind: 'ashenMoth', worldBeast: 'ashenMoth' }), 'ashenMoth'); assert.equal(helmetBeastOf({ kind: 'ashling' }), '');
  const e: any = { kind: 'hitchcrown', hitchcrown: true }, d = helmetMaterialDrop(s, e)!; assert.equal(d.material, 'crownRibbon'); assert.equal(s.materials.crownRibbon, 1); assert.match(d.detail, /Crown of Ribbons/);
  assert.equal(helmetMaterialDrop(s, e), null, 'once a creature');
  assert.equal(helmetMaterialDrop(s, { kind: 'hitchcrown', hitchcrown: true, noRewards: true }), null); assert.equal(helmetMaterialDrop(s, { kind: 'hitchcrown', hitchcrown: true, summonedBy: 'q' }), null);
  assert.equal(helmetMaterialDrop(s, { kind: 'voidWalker', worldBeast: 'voidWalker' })?.material, 'voidGlass');
  assert.match(helmetMaterialDrop(s, { kind: 'ashenMoth', worldBeast: 'ashenMoth' })!.detail, /once you reach a town 1000 sections/, 'the gate is named while it is shut');
  for (const m of Object.values(HELMET_MATERIALS)) assert.ok(m.every >= 1 && Object.values(BOSS_HELMET_RECIPES).some((r: any) => r[Object.keys(HELMET_MATERIALS).find((k) => (HELMET_MATERIALS as any)[k] === m)!] === 4));
  assert.match(read('../src/game.ts'), /helmetMaterialDrop\(this\.save, e\)/, 'called from defeatEnemy');
});

test('making a helmet: what it needs, the gate first; made, it is owned and worn; the materials spent', () => {
  const s = fresh();
  assert.ok(helmetRecipeMissing(s, 'hoop-halo:head').includes('4 more hoop shard'));
  s.materials.hoopShard = 4; s.materials.cinderIron = 30; s.materials.lumenDust = 30;
  assert.equal(canCraftHelmet(s, 'hoop-halo:head'), true); const r = craftHelmet(s, 'hoop-halo:head'); assert.equal(r.ok, true, r.message);
  assert.equal(wornSkin(s, 'head'), 'hoop-halo:head'); assert.equal(s.materials.hoopShard, 0); assert.equal(s.materials.cinderIron, 22); assert.equal(craftHelmet(s, 'hoop-halo:head').ok, false, 'once');
  // the gated: refused with the materials in hand until a town past section 1000 is reached
  s.materials.voidGlass = 4; assert.equal(helmetGateShut(s, 'void-mask:head'), true); assert.equal(canCraftHelmet(s, 'void-mask:head'), false);
  assert.match(helmetRecipeMissing(s, 'void-mask:head')[0], /reach a town 1000 sections/); const no = craftHelmet(s, 'void-mask:head'); assert.equal(no.ok, false); assert.equal(s.materials.voidGlass, 4, 'nothing spent');
  farTown(s); assert.equal(cosmeticGateOpen(s, 'far1000'), true); assert.equal(helmetGateShut(s, 'void-mask:head'), false);
  assert.equal(craftHelmet(s, 'void-mask:head').ok, true); assert.equal(wornSkin(s, 'head'), 'void-mask:head');
  // the ungated never wait
  const t = fresh(); for (const id of ['hoopHalo', 'belfryCowl', 'ribbonCrown', 'facetHelm']) assert.equal(helmetGateShut(t, BOSS_HELMETS[id].skin), false);
  // the save keeps it (additive at schema 14)
  const back: any = migrateSave(JSON.parse(JSON.stringify(s))); assert.equal(wornSkin(back, 'head'), 'void-mask:head'); assert.ok(ownsSkin(back, 'hoop-halo:head'));
  // the Wardrobe's Head row: each helmet by name with its Make button until made
  const row = wardrobeArmourRows(fresh()).find((q) => q.type === 'head')!;
  for (const k of SKINS) { const e = row.skins.find((q: any) => q.id === k); assert.ok(e && e.craft && e.helmet && e.name !== '?', k); }
  assert.equal(row.skins.find((q: any) => q.id === 'void-mask:head').can, false);
});

test('the head toggle (on by default): the helmet replaces the robot\'s head, the suit\'s helmet, a skin\'s helm, the Clamp, the Headdress\'s mask; off, the gear\'s own head shows', () => {
  const s = wear(fresh(), 'belfryCowl'); assert.equal(headOverGear(s), true, 'on by default'); assert.equal(s.wayfarer.cosmetics.headOverGear, undefined, 'nothing stored for the default');
  const L = frameHeadLook(s, ''); assert.equal(L.head, 'helm:belfryCowl'); assert.equal(L.headStd, BOSS_HELMETS.belfryCowl.std);
  const R = frameHeadLook(s, 'robot'); assert.equal(R.head, 'helm:belfryCowl'); assert.equal(R.robotHead, 'belfryCowl', 'the robot\'s viewport');
  assert.equal(robotHeadKey('playerRobot', 'belfryCowl'), 'playerRobot:~belfryCowl'); assert.equal(modelTriangleCount('playerRobot:~belfryCowl'), modelTriangleCount('playerRobot'), 'the viewport costs what the robot does');
  assert.equal(frameHeadLook(s, 'suit').head, 'helm:belfryCowl', 'the suit\'s helmet replaced');
  s.equipment.secondary = { id: `${CLAMP_ITEM.key}-1`, name: CLAMP_ITEM.name, slot: 'secondary', power: 5 }; assert.equal(frameHeadLook(s, '').head, 'helm:belfryCowl', 'over the Skull Clamp');
  s.equipment.primary = asceticItem(s, 0); const A = frameHeadLook(s, ''); assert.equal(A.bare, true, 'the gaunt body, its gold mask left off'); assert.match(A.bodyKit, /Bare$/);
  const h = wear(fresh(), 'hoopHalo'); grantSkin(h, 'hoopward:armour'); wearSkin(h, 'armour', 'hoopward:armour'); assert.equal(frameHeadLook(h, '').bodyKit, 'bossHoopwardBare', 'the harness\'s circlet under it');
  // off: the gear's own head shows everywhere; with nothing on her head the helmet is still worn
  setHeadOverGear(s, false); assert.equal(s.wayfarer.cosmetics.headOverGear, false); assert.equal(headOverGear(s), false);
  assert.equal(frameHeadLook(s, 'robot').head, ''); assert.equal(frameHeadLook(s, 'robot').robotHead, 'ascetic'); assert.equal(frameHeadLook(s, 'suit').head, 'helmet', 'the suit\'s helmet on the gaunt body');
  assert.equal(frameHeadLook(s, '').head, 'clamp', 'the Clamp shows'); s.equipment.secondary = null;
  const F = frameHeadLook(s, ''); assert.equal(F.head, '', 'the Headdress\'s mask shows'); assert.equal(F.bare, false);
  setHeadOverGear(h, false); assert.equal(frameHeadLook(h, '').head, '', 'the harness\'s circlet shows'); assert.equal(frameHeadLook(h, '').bodyKit, 'bossHoopward');
  const plain = wear(fresh(), 'voidMask'); setHeadOverGear(plain, false); assert.equal(frameHeadLook(plain, '').head, 'helm:voidMask', 'nothing to show instead: still worn'); assert.equal(frameHeadLook(plain, 'suit').head, ''); assert.equal(frameHeadLook(plain, 'robot').head, '');
  // the save: kept, a stray value dropped (additive at schema 14)
  assert.equal((migrateSave(JSON.parse(JSON.stringify(plain))) as any).wayfarer.cosmetics.headOverGear, false);
  const bad: any = JSON.parse(JSON.stringify(plain)); bad.wayfarer.cosmetics.headOverGear = 'yes'; assert.equal((migrateSave(bad) as any).wayfarer.cosmetics.headOverGear, undefined);
  setHeadOverGear(plain, true); assert.equal(plain.wayfarer.cosmetics.headOverGear, undefined, 'on again: nothing stored');
  // the crafted head pieces (head-pieces.ts) follow the same toggle: the robot's viewport and the suit's helmet
  for (const [id, kit] of [['antler-crest:head', 'antlerCrest'], ['bloomhead:head', 'bloomhead']]) { const q = fresh(); grantSkin(q, id); wearSkin(q, 'head', id);
    assert.equal(frameHeadLook(q, 'robot').robotHead, kit); assert.equal(frameHeadLook(q, 'suit').head, kit); assert.equal(frameHeadLook(q, '').head, kit);
    setHeadOverGear(q, false); assert.equal(frameHeadLook(q, 'robot').robotHead, ''); assert.equal(frameHeadLook(q, 'suit').head, ''); assert.equal(frameHeadLook(q, '').head, kit, 'nothing to show instead'); }
  // the Wardrobe's Head row carries the toggle
  assert.equal(wardrobeArmourRows(plain).find((q) => q.type === 'head')!.overGear, true); assert.match(read('../src/wardrobe.ts'), /Over gear's head/);
});

test('the Close View kits: every frame in the shared head room, on the Head bone, sampled whole on both bodies; the motion by frame', () => {
  assert.equal(HEAD_ROOM, HEAD_OVERLAY_TRIANGLES, 'no room grows');
  for (const [k, list] of Object.entries(BOSS_HELMET_HEAD_KITS)) { assert.ok(bossHelmetTriangles(k) <= HEAD_OVERLAY_TRIANGLES && bossHelmetTriangles(k) > 30, `${k}: ${bossHelmetTriangles(k)}`); assert.ok(list.every((p: any) => p.node === 3), k); }
  assert.ok(BOSS_HELMET_HEAD_PARTS.length < Object.values(BOSS_HELMET_HEAD_KITS).flat().length, 'still parts shared between frames');
  // frames: the plain kit under Reduced Motion; the loop on the clock; the run frames while she moves; the Facet Helm parting in a dodge
  assert.equal(helmetFrameKit('helm:hoopHalo', 5000, true), 'helm:hoopHalo'); assert.equal(helmetFrameKit('helm:hoopHalo', 5000), `helm:hoopHalo#${Math.floor(5000 / 10000 * 40)}`);
  assert.equal(helmetFrameKit('helm:hoopHalo', 5000 + BOSS_HELMET_MOTION.hoopHalo.period), helmetFrameKit('helm:hoopHalo', 5000), 'a loop');
  assert.match(helmetFrameKit('helm:ribbonCrown', 300, false, false, 2), /~/); assert.match(helmetFrameKit('helm:ribbonCrown', 300, false, false, 0), /#/);
  assert.equal(helmetFrameKit('helm:facetHelm', 300, false, true), 'helm:facetHelm!'); assert.equal(helmetFrameKit('helm:facetHelm', 300, false, false), 'helm:facetHelm');
  assert.equal(helmetFrameKit('crystalMask', 300), 'crystalMask', 'other heads untouched'); assert.ok(isBossHelmetKit('helm:voidMask#3') && !isBossHelmetKit('crystalMask'));
  // the parted Facet Helm stands farther out than the closed one
  const reach = (k: string) => Math.max(...BOSS_HELMET_HEAD_KITS[k].filter((p: any) => p.role === 'plate').flatMap((p: any) => p.vertices.map((v: any) => v[2])));
  assert.ok(reach('helm:facetHelm!') > reach('helm:facetHelm') + .02);
  // the Void Mask encloses the head and sweeps back past it; the cowl leaves the face open (no part crosses the face's front)
  const V = BOSS_HELMET_HEAD_KITS['helm:voidMask'].flatMap((p: any) => p.vertices); assert.ok(Math.min(...V.map((q: any) => q[2])) < -.3 && Math.max(...V.map((q: any) => q[2])) > .232);
  // the Hoop Halo floats over the crown (y 2.325), never resting on the head, and bobs between frames (still under Reduced Motion)
  const ys = (k: string) => BOSS_HELMET_HEAD_KITS[k].flatMap((p: any) => p.vertices.map((v: any) => v[1]));
  assert.ok(Math.min(...ys('helm:hoopHalo')) > 2.33, `a gap over the head (${Math.min(...ys('helm:hoopHalo'))})`);
  assert.ok(Math.abs(Math.min(...ys('helm:hoopHalo#3')) - Math.min(...ys('helm:hoopHalo#0'))) > .004, 'it bobs');
  // sampled whole, male and female, through the same input setter close-view.ts uses
  const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
  const male = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), female = closeViewHeroBodyAsset(male, 'female');
  for (const id of BOSS_HELMET_IDS) for (const [asset, body] of [[male, 'male'], [female, 'female']] as const) {
    const s = wear(fresh(body), id), st = createHeroPoseState(asset), fr = createHeroFrame(asset), I: any = { nowMs: 1700, reducedMotion: false, x: 3, y: 4, groundZ: .3, liftZ: 0, yaw: .4, height: 1.3776, speed: 1, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true };
    setHeroHeadInput(I, s, '', HERO_GAUNT.bare, true); assert.ok(sampleCloseViewHero(asset, st, I, fr));
    assert.equal(fr.headKit, I.headKit); assert.equal(fr.headVertexCount, tris(BOSS_HELMET_HEAD_KITS[I.headKit]) * 3, `${id} ${body}`);
    const buf = new Float32Array(200000), n = writeCloseViewClampHead(buf, 0, { alpha: 1 }, fr); assert.equal(n, fr.headVertexCount * MODEL_FLOATS);
    for (let i = 0; i < n; i++) assert.ok(Number.isFinite(buf[i]));
  }
  // in the power suit: with the toggle on the helmet in the suit helmet's place (the suit's pack kept); off, the suit's own helmet
  for (const on of [true, false]) { const s = wear(fresh(), 'voidMask'); setHeadOverGear(s, on); const st = createHeroPoseState(male), fr = createHeroFrame(male), I: any = { nowMs: 0, reducedMotion: true, x: 0, y: 0, groundZ: 0, liftZ: 0, yaw: 0, height: 1.3776, speed: 0, gaitPhase: 0, action: null, alpha: 1, tint: [1, 1, 1], hitFlash: 0, wayfarerKit: true, powerSuit: true };
    setHeroHeadInput(I, s, 'suit', HERO_GAUNT.bare); assert.ok(sampleCloseViewHero(male, st, I, fr)); assert.equal(fr.headKit, on ? 'helm:voidMask' : ''); assert.equal(fr.kitSet, on ? 'suitPack' : 'suit'); }
});

test('Standard View: each helmet drawn over her head in its own colours, every facing, both bodies; the Clamp hidden under it', () => {
  const rec = () => { const fills: string[] = []; const ctx: any = new Proxy({ canvas: { width: 390, height: 844 }, globalAlpha: 1, measureText: () => ({ width: 10 }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) },
    { get: (o: any, k: string) => k in o ? o[k] : (...a: any[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${k}: ${a}`); }, set: (o: any, k: string, v: any) => { if (k === 'fillStyle' && typeof v === 'string') fills.push(v); o[k] = v; return true; } }); return { ctx, fills }; };
  const marks: Record<string, string> = { voidMask: 'shell', hoopHalo: 'eye' /* the hoop itself is stroked */, belfryCowl: 'stone', ribbonCrown: 'bone', facetHelm: 'seam', mothVeil: 'cap', spinnerLantern: 'cap' /* 2026-12-28: the Kitefather's */ };
  for (const id of BOSS_HELMET_IDS) for (const body of ['male', 'female']) for (const facing of ['down', 'up', 'left', 'right']) for (const size of [300, 48]) {
    const s = wear(fresh(body), id), r = rec(); drawWayfarerSprite(r.ctx, s, size, 0, 0, false, facing);
    assert.ok(r.fills.includes((BOSS_HELMETS[id].std as any)[marks[id]]), `${id} ${body} ${facing} ${size}`); }
  const s = wear(fresh(), 'facetHelm'); s.equipment.secondary = { id: `${CLAMP_ITEM.key}-1`, name: CLAMP_ITEM.name, slot: 'secondary', power: 5 };
  const r = rec(); drawWayfarerSprite(r.ctx, s, 300, 0, 0, false, 'down'); assert.ok(!r.fills.includes('#8fe3ff'), 'the Clamp\'s glass not drawn'); assert.ok(r.fills.includes(BOSS_HELMETS.facetHelm.std.face));
});
