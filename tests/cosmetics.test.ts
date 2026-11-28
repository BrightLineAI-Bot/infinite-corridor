// Cosmetics, step 2 (cosmetics.ts, close-view-skins.ts, cosmetics-render.ts, the Wardrobe's Skins list): the save's shape and its
// migration, skins that belong to a type (not a copy), the Wardrobe caches' determinism and their place after generation, the
// skinned meshes baked once and inside their caps, the Standard View defaults (the plain bar, the Jitte as a skin, the new Cinder
// Pike drawing, the staff unchanged) and the Wardrobe's wear flow.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { COSMETICS, COSMETIC_TYPES, COSMETIC_RARITY, WARDROBE_CACHE, ensureCosmetics, grantSkin, wearSkin, wornSkin, ownsSkin, cosmeticsFound, cosmeticTypeOf, heroGearSkin, stdWeaponLook, STD_PLAIN,
  cacheInCrossing, cacheInSection, addCrossingCache, addSectionCache, cacheSkin, openWardrobeCache, grantAllCosmetics, equippedSkin } from '../src/cosmetics.ts';
import { CLOSE_VIEW_SKIN_EMISSIVE, triangleCount, skinBakeCount } from '../src/close-view-skins.ts';
import { CLOSE_VIEW_ACTOR_LOOK } from '../src/close-view-gl.ts';
import { READING_BANDS } from '../src/lore.ts';
import { heroGearParts, writeCloseViewHeroGear, HERO_GEAR_SKIN_TRIANGLES, HERO_EQUIPMENT_MAX_TRIANGLES, JITTE_FORM } from '../src/close-view-models.ts';
import { HERO_GREAT_SWEEP, GREAT_SWEEP_HELD_TRIANGLES, ORRERY_HELD_TRIANGLES, writeCloseViewHeldTool } from '../src/close-view-sweep-gear.ts';
import { drawWayfarerSprite, SALVAGE_BLADE_STD } from '../src/renderer.ts';
import { CINDER_PIKE_STD, quandrixStaffColors } from '../src/cosmetics-render.ts';
import { decodeCloseViewHero } from '../src/close-view-hero.ts';
import { createWardrobePose, poseWardrobe, wardrobeSkinRows, wardrobeWear, wardrobeTryOn } from '../src/wardrobe.ts';

const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const journey = (seed = 'COSMETICS') => { const s: any = freshSave(); s.seed = seed; return s; };
const typeItem = (id: string, extra = {}) => ({ ...COSMETIC_TYPES.find((t) => t.id === id)!.item, power: 6, ...extra });
const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const flatMap = (w = 24, h = 24) => ({ width: w, entry: { x: 4, y: 5 }, objects: [{ id: 'exit', kind: 'exit', x: 4, y: 5 }], tiles: Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w), kind: 'floor' })) });

test('the table: fifteen types, a Crystalline skin for each and the Jitte; ids unique; every rarity has its placement numbers', () => {
  assert.deepEqual(COSMETIC_TYPES.map((t) => t.id), ['salvage-blade', 'cinder-pike', 'verge-cleaver', 'iron-fists', 'fourfold-daggers', 'quandrix-staff', 'spark-coil', 'needle-caster', 'lumen-spindle', 'rift-bombard', 'hammerfall', 'great-sweep', 'aether-orrery', 'blunderbuss', 'carbine']);
  assert.equal(new Set(COSMETICS.map((c) => c.id)).size, COSMETICS.length);
  for (const t of COSMETIC_TYPES) assert.equal(COSMETICS.filter((c) => c.set === 'crystalline' && c.type === t.id).length, 1, t.id);
  assert.equal(COSMETICS.length, 33); // 15 Crystalline, the Jitte, 15 Wraithsteel, the Crystalline and Wraith armour (steps 4 and 5)
  const jitte = COSMETICS.find((c) => c.id === 'jitte:salvage-blade')!; assert.equal(jitte.name, 'the Jitte'); assert.equal(jitte.std.jitte, true); assert.equal(jitte.close.shape, 'jitte');
  for (const c of COSMETICS) { assert.ok(COSMETIC_RARITY[c.rarity], c.id); if (COSMETIC_TYPES.find((t) => t.id === c.type)?.slot === 'secondary') assert.equal(c.std, null, `${c.id}: no Standard View change for tools`); }
  for (const r of Object.values(COSMETIC_RARITY)) for (const k of ['dungeon', 'world']) assert.ok(r[k].chance > 0 && r[k].chance < .05 && r[k].minDepth >= 2, 'rare');
  assert.ok(COSMETIC_RARITY.veryRare.dungeon.chance < COSMETIC_RARITY.rare.dungeon.chance && COSMETIC_RARITY.veryRare.dungeon.minDepth > COSMETIC_RARITY.rare.dungeon.minDepth, 'the armour hook: rarer and farther');
  assert.deepEqual([...CLOSE_VIEW_SKIN_EMISSIVE], [...CLOSE_VIEW_ACTOR_LOOK.emissive], 'the skins\' emissive list is the renderer\'s');
  assert.deepEqual({ ...WARDROBE_CACHE.readingBands }, READING_BANDS);
});

test('save: absent on a fresh journey; normalised on load: unknown fields kept, unknown and duplicate ids dropped, a worn skin must be owned and fit', () => {
  const fresh = journey(); assert.equal(fresh.wayfarer.cosmetics, undefined, 'nothing stored until the first find');
  assert.equal(migrateSave(structuredClone(fresh)).wayfarer.cosmetics, undefined);
  const raw = { ...structuredClone(fresh), wayfarer: { body: 'female', later: 1, cosmetics: { owned: ['crystalline:cinder-pike', 'future:thing', 'crystalline:cinder-pike', 7, 'jitte:salvage-blade'],
    worn: { 'cinder-pike': 'crystalline:cinder-pike', carbine: 'crystalline:cinder-pike', 'verge-cleaver': 'crystalline:verge-cleaver', bogus: 'x' }, caches: { 'world:3,4': { state: 'waiting', rarity: 'rare', x: 5, y: 6, extra: true }, bad: { state: 'nope' }, gone: 4 }, note: 'kept' } } };
  const s = migrateSave(JSON.parse(JSON.stringify(raw)));
  assert.deepEqual(s.wayfarer.cosmetics, { owned: ['crystalline:cinder-pike', 'jitte:salvage-blade'], worn: { 'cinder-pike': 'crystalline:cinder-pike' }, caches: { 'world:3,4': { state: 'waiting', rarity: 'rare', x: 5, y: 6, extra: true } }, note: 'kept' });
  assert.equal(s.wayfarer.body, 'female'); assert.equal(s.wayfarer.later, 1); assert.equal(s.version, 14);
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(s))).wayfarer, s.wayfarer, 'stable through another save and load');
  for (const bad of [null, 'x', [], 3]) { const t = migrateSave({ ...structuredClone(fresh), wayfarer: { body: 'male', cosmetics: bad } }); assert.deepEqual(t.wayfarer.cosmetics, { owned: [], worn: {}, caches: {} }); }
  const e: any = {}; ensureCosmetics(e); assert.deepEqual(e, {}, 'absent stays absent');
});

test('a skin belongs to the type: it carries over to another copy, an upgrade and a new find; worn only once owned', () => {
  const s = journey();
  assert.equal(wearSkin(s, 'cinder-pike', 'crystalline:cinder-pike').ok, false, 'not found yet');
  assert.equal(grantSkin(s, 'crystalline:cinder-pike'), true); assert.equal(grantSkin(s, 'crystalline:cinder-pike'), false);
  assert.equal(wearSkin(s, 'verge-cleaver', 'crystalline:cinder-pike').ok, false, 'not that type');
  assert.equal(wearSkin(s, 'cinder-pike', 'crystalline:cinder-pike').ok, true);
  for (const copy of [typeItem('cinder-pike'), typeItem('cinder-pike', { upgradeRank: 5, power: 20 }), { id: 'primary-cinder-pike', name: 'Cinder Pike', slot: 'primary', tier: 'relic', affixes: [] }]) {
    s.equipment.primary = copy; assert.equal(cosmeticTypeOf(copy, 'primary'), 'cinder-pike');
    assert.equal(heroGearSkin(s, 'cinder-pike'), 'crystalline:cinder-pike'); assert.equal(stdWeaponLook(s).pike, COSMETICS.find((c) => c.id === 'crystalline:cinder-pike')!.std.pike);
  }
  assert.equal(heroGearSkin(s, 'spark-coil'), '', 'a tool profile reads the tool\'s skin');
  assert.equal(heroGearSkin(s, 'shovel-dig'), ''); assert.equal(wearSkin(s, 'cinder-pike', '').ok, true); assert.equal(wornSkin(s, 'cinder-pike'), '');
  s.equipment.secondary = typeItem('spark-coil'); assert.equal(cosmeticTypeOf(s.equipment.secondary, 'secondary'), 'spark-coil');
  s.equipment.secondary = typeItem('spark-coil', { upgradeRank: 30 }); assert.equal(cosmeticTypeOf(s.equipment.secondary, 'secondary'), 'carbine', 'the Spark Coil drawn as the Carbine wears the Carbine\'s');
  assert.equal(cosmeticTypeOf({ id: 'primary-mystery', name: 'Odd Thing', slot: 'primary' }, 'primary'), null);
  grantAllCosmetics(s, 'crystalline'); assert.equal(cosmeticsFound(s).found, COSMETICS.length); assert.equal(equippedSkin(s, 'secondary'), 'crystalline:carbine');
});

test('the caches are deterministic by seed and site, rare, placed after generation, and open to a skin not owned yet', () => {
  const ids = []; for (let rx = -12; rx <= 12; rx++) for (let ry = -12; ry <= 12; ry++) ids.push(`dungeon:S:g4:${rx}:${ry}:keep`);
  const roll = (seed: string) => ids.map((id) => cacheInCrossing(seed, id));
  assert.deepEqual(roll('ALPHA'), roll('ALPHA')); assert.notDeepEqual(roll('ALPHA'), roll('BETA'));
  const share = roll('ALPHA').filter(Boolean).length / ids.length; assert.ok(share > .005 && share < .08, `rare (${share})`);
  assert.equal(cacheInCrossing('ALPHA', 'dungeon:S:g4:0:1:keep'), null, 'never at the Refuge\'s door'); assert.equal(cacheInCrossing('ALPHA', 'pentagon:S:3:4:f1'), null, 'ordinary crossings only');
  let worlds = 0; for (let rx = -30; rx <= 30; rx++) for (let ry = -30; ry <= 30; ry++) if (cacheInSection('ALPHA', rx, ry)) worlds++; assert.ok(worlds > 3 && worlds < 61 * 61 * .02, `world caches rare (${worlds})`);
  // a crossing with one: laid on open floor away from the entry, the map otherwise untouched, the same spot every load
  const id = ids.find((q) => cacheInCrossing('ALPHA', q))!, s = journey('ALPHA');
  const map: any = flatMap(), before = structuredClone(map), o = addCrossingCache(map, s, id)!;
  assert.ok(o && o.kind === 'wardrobeCache' && o.actions[0] === 'open'); assert.deepEqual(map.tiles, before.tiles, 'no tile changes'); assert.deepEqual(map.objects.slice(0, -1), before.objects);
  assert.ok(Math.hypot(o.x - 4, o.y - 5) >= WARDROBE_CACHE.away);
  const again: any = flatMap(); assert.deepEqual(addCrossingCache(again, s, id), o, 'the same every load'); assert.equal(addCrossingCache(again, s, id), null, 'once a map');
  assert.equal(s.wayfarer.cosmetics, undefined, 'laying stores nothing');
  const skin = cacheSkin(s, o.site, o.rarity); assert.deepEqual(cacheSkin(journey('ALPHA'), o.site, o.rarity), skin, 'the same skin for the same seed and site');
  const r = openWardrobeCache(s, o); assert.ok(r.ok && r.first && r.skin.id === skin.id && ownsSkin(s, skin.id)); assert.match(r.message, /1 of 33 found/);
  assert.equal(openWardrobeCache(s, { ...o, state: 'closed' }).first, false, 'never twice'); assert.equal(addCrossingCache(flatMap() as any, s, id), null, 'an opened crossing\'s cache is not laid again');
  // every skin, then empty
  const t = journey('ALPHA'), seen = new Set(); for (let i = 0; i < COSMETICS.length; i++) { const k = openWardrobeCache(t, { kind: 'wardrobeCache', site: `x${i}`, rarity: 'rare' }); seen.add(k.skin.id); }
  assert.equal(seen.size, COSMETICS.length, 'no duplicates, types not used included'); assert.equal(openWardrobeCache(t, { kind: 'wardrobeCache', site: 'last', rarity: 'rare' }).skin, undefined);
});

test('existing journeys are not regenerated: the caches come after generation, and the open world only gives one to ground never seen', () => {
  const game = read('../src/game.ts');
  assert.match(game, /generatePinnedDungeon\(this\.save, loadingId[\s\S]{0,2000}addTornPage\(this\.map,this\.save,this\.areaId\(\)\);[^\n]*addCrossingCache\(this\.map,this\.save,this\.areaId\(\)\)/, 'after the pinned generation, beside the Torn Pages');
  assert.match(game, /addSectionCache\(this\.map,this\.save,this\.rx,this\.ry,!this\.save\.atlas\?\.\[`\$\{this\.rx\},\$\{this\.ry\}`\]\)/);
  const at = game.indexOf('addSectionCache('), atlas = game.indexOf('const atlas = (this.save.atlas ||= {}), key = `${this.rx},${this.ry}`'); assert.ok(at > 0 && atlas > at, 'read before this load records the section');
  let rx = 0, ry = 0; out: for (rx = 2; rx < 60; rx++) for (ry = 0; ry < 60; ry++) if (cacheInSection('WORLD', rx, ry)) break out;
  const s = journey('WORLD'), seenMap: any = flatMap();
  assert.equal(addSectionCache(seenMap, s, rx, ry, false), null, 'seen before: unchanged'); assert.equal(s.wayfarer.cosmetics, undefined);
  const map: any = flatMap(), o = addSectionCache(map, s, rx, ry, true)!; assert.ok(o, 'first seen: one'); assert.equal(s.wayfarer.cosmetics.caches[`world:${rx},${ry}`].state, 'waiting');
  assert.deepEqual(addSectionCache(flatMap() as any, s, rx, ry, false), o, 'recorded, so it waits there on the next visit');
  openWardrobeCache(s, o); assert.equal(addSectionCache(flatMap() as any, s, rx, ry, false), null);
  assert.equal(addSectionCache({ ...flatMap(), settlement: true } as any, journey('WORLD'), rx, ry, true), null, 'never in a town');
});

test('zero per-frame cost: a skinned mesh is baked once per skin and profile and then only looked up', () => {
  const a = heroGearParts('cinder-pike', 'crystalline:cinder-pike'), n = skinBakeCount();
  for (let i = 0; i < 100; i++) assert.equal(heroGearParts('cinder-pike', 'crystalline:cinder-pike'), a);
  assert.equal(skinBakeCount(), n, 'no new bake'); assert.equal(heroGearParts('cinder-pike', ''), heroGearParts('cinder-pike'), 'the default is the default mesh');
  const out = new Float32Array(400 * 30), gear = { profile: 'cinder-pike', skin: 'crystalline:cinder-pike', leftSocket: I4, rightSocket: I4, primaryStage: null };
  const w1 = writeCloseViewHeroGear(out, 0, gear), copy = out.slice(0, w1), w2 = writeCloseViewHeroGear(out, 0, gear);
  assert.equal(w1, w2); assert.deepEqual(out.slice(0, w2), copy);
  assert.notDeepEqual(copy, (() => { const o = new Float32Array(400 * 30), k = writeCloseViewHeroGear(o, 0, { ...gear, skin: '' }); return o.slice(0, k); })(), 'and it looks different');
  for (const src of ['../src/close-view.ts', '../src/close-view-models.ts']) assert.doesNotMatch(read(src), /bakeSkinnedGear\(/, `${src} never bakes in the frame path`);
});

test('every skin stays inside its triangle cap on every profile it is drawn on, and keeps the grip and length of its weapon', () => {
  const profiles = { 'salvage-blade': ['salvage-blade', 'melee'], 'cinder-pike': ['cinder-pike'], 'verge-cleaver': ['verge-cleaver'], 'iron-fists': ['fist', 'fistCharge'], 'fourfold-daggers': ['fourfold-daggers'], 'quandrix-staff': ['quandrix-staff'],
    'spark-coil': ['spark-coil', 'emitter'], 'needle-caster': ['needle-caster', 'emitter'], 'lumen-spindle': ['lumen-spindle', 'emitter'], 'rift-bombard': ['rift-bombard', 'emitter'], hammerfall: ['hammer', 'emitter'], 'great-sweep': ['great-sweep', 'mirage'],
    'aether-orrery': ['orrery-tap', 'orrery-release'], blunderbuss: ['blunderbuss', 'emitter'], carbine: ['carbine', 'emitter'] };
  assert.equal(HERO_GEAR_SKIN_TRIANGLES, 96); assert.equal(HERO_EQUIPMENT_MAX_TRIANGLES, 220, 'the caps are unchanged');
  const extent = (parts: any[]) => { let lo = Infinity, hi = -Infinity; for (const p of parts) for (let i = 0; i < p.mesh.length; i += 9) { const z = p.mesh[i + 2] + (p.pz || 0); lo = Math.min(lo, z); hi = Math.max(hi, z); } return [lo, hi]; };
  for (const c of COSMETICS) for (const p of profiles[c.type] || []) { // the body skins have no held gear (crystal-armour.test.ts)
    const base = heroGearParts(p), skinned = heroGearParts(p, c.id), twin = ['fist', 'fistCharge', 'fourfold-daggers'].includes(p);
    assert.ok(triangleCount(skinned) <= (twin ? 48 : 96), `${c.id} on ${p}: ${triangleCount(skinned)}`); assert.ok(triangleCount(skinned) >= triangleCount(base) || c.close.shape, `${c.id} on ${p}: nothing removed`);
    if (c.set === 'crystalline' && !twin) { const [a, b] = extent(base), [x, y] = extent(skinned); const grow = c.close.shape ? .35 : .2; /* the Great Sweep's stub regrows its broken blade in crystal */ assert.ok(x > a - grow && y < b + grow, `${c.id} on ${p}: the same weapon`); }
    for (const q of skinned) for (let i = 0; i < q.mesh.length; i++) assert.ok(Number.isFinite(q.mesh[i]));
  }
  assert.equal(triangleCount(heroGearParts('salvage-blade', 'jitte:salvage-blade')), 72); assert.ok(JITTE_FORM.hook.top < JITTE_FORM.rod[2]);
  // the held tools keep their own share exactly
  const out = new Float32Array(400 * 30);
  for (const [kind, skin, tris] of [['great-sweep', 'crystalline:great-sweep', GREAT_SWEEP_HELD_TRIANGLES], ['orrery', 'crystalline:aether-orrery', ORRERY_HELD_TRIANGLES]] as const) {
    const n = writeCloseViewHeldTool(out, 0, { offhand: kind, offhandSocket: I4, offhandSkin: skin, clock: 0, still: true }); assert.equal(n / 30, tris, kind);
    const d = writeCloseViewHeldTool(out, 0, { offhand: kind, offhandSocket: I4, clock: 0, still: true }); assert.equal(d, n);
  }
  assert.equal(GREAT_SWEEP_HELD_TRIANGLES, triangleCount(HERO_GREAT_SWEEP));
  // the inner light is an exact emissive colour; nothing else is mistaken for one
  const light = [0x7f / 255, 0xe7 / 255, 1].map(Math.fround);
  for (const c of COSMETICS.filter((q) => q.set === 'crystalline')) for (const p of profiles[c.type] || []) for (const q of heroGearParts(p, c.id)) for (let i = 0; i < q.mesh.length; i += 9) {
    const rgb = [q.mesh[i + 6], q.mesh[i + 7], q.mesh[i + 8]], isLight = rgb.every((v, k) => Math.abs(v - light[k]) < 1e-6);
    if (!isLight) for (const e of CLOSE_VIEW_ACTOR_LOOK.emissive) { const E = [(e >> 16) / 255, ((e >> 8) & 255) / 255, (e & 255) / 255]; assert.ok(Math.abs(rgb[0] - E[0]) + Math.abs(rgb[1] - E[1]) + Math.abs(rgb[2] - E[2]) > .03, `${c.id}: no accidental glow`); }
  }
});

test('Standard View: a new Salvage Blade is the plain bar the other weapons share; the Jitte is a skin; the Pike has its own drawing; the staff is unchanged', () => {
  const rec = () => { const calls: string[] = []; const ctx: any = new Proxy({}, { get: (_t, k) => typeof k === 'string' && /^[a-z]/.test(k) && !['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'lineCap'].includes(k) ? (...a: any[]) => calls.push(`${k}(${a.map((v) => typeof v === 'number' ? Math.round(v) : String(v)).join(',')})`) : undefined, set: (_t, k, v) => { calls.push(`${String(k)}=${v}`); return true; } }); return { calls, ctx }; };
  const draw = (s: any, tool = false) => { const r = rec(); drawWayfarerSprite(r.ctx, s, 40, 1, 1, tool); return r.calls; };
  const s = journey(); s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 };
  assert.equal(stdWeaponLook(s).jitte, false, 'not the default');
  const plain = draw(s); assert.ok(!plain.includes(`fillStyle=${SALVAGE_BLADE_STD.blade}`), 'no jitte rects');
  const bars = ['verge-cleaver', 'fourfold-daggers', 'iron-fists'].map((t) => { s.equipment.primary = typeItem(t); return draw(s).join('\n'); });
  s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 };
  for (const b of bars) assert.equal(b, plain.join('\n'), 'the same plain bar for all four');
  grantSkin(s, 'jitte:salvage-blade'); wearSkin(s, 'salvage-blade', 'jitte:salvage-blade');
  const jitte = draw(s); assert.ok(jitte.includes(`fillStyle=${SALVAGE_BLADE_STD.tine}`) && jitte.includes(`fillStyle=${SALVAGE_BLADE_STD.break}`), 'the Jitte when worn');
  grantSkin(s, 'crystalline:salvage-blade'); wearSkin(s, 'salvage-blade', 'crystalline:salvage-blade');
  const crystal = draw(s); assert.ok(crystal.includes(`fillStyle=${COSMETICS.find((c) => c.id === 'crystalline:salvage-blade')!.std.bar}`), 'a skin colours the bar'); assert.equal(crystal.length, plain.length, 'colour only');
  s.equipment.primary = typeItem('cinder-pike'); const pike = draw(s);
  assert.ok(pike.includes(`strokeStyle=${CINDER_PIKE_STD.colors.shaft}`) && pike.includes(`fillStyle=${CINDER_PIKE_STD.colors.iron}`), 'the pike drawn in hand');
  const rects = (calls: string[]) => calls.filter((c) => c.startsWith('fillRect(')).length; assert.equal(rects(pike), rects(plain) - 1 + 1, 'no bar under it: the bar\'s rect is gone and the pike\'s collar is its one rect');
  const pikeTool = draw(s, true); assert.ok(!pikeTool.includes(`strokeStyle=${CINDER_PIKE_STD.colors.shaft}`), 'tools: no change (the tool in hand, no pike drawn)');
  s.equipment.primary = typeItem('quandrix-staff'); const staff = draw(s);
  assert.equal(quandrixStaffColors(null), null, 'no skin: the staff draws with its own colours'); assert.ok(staff.includes('strokeStyle=#4a3a5c'), 'the staff as before');
  assert.equal(stdWeaponLook(journey()), stdWeaponLook(journey()), 'memoised'); assert.equal(stdWeaponLook({}), STD_PLAIN);
});

test('the Wardrobe: rows a type with Default, found skins and locked ones; wearing shows at once; a try-on never touches the save', () => {
  const s = journey(); s.equipment.primary = { id: 'salvage-blade', name: 'Salvage Blade', slot: 'primary', power: 1 };
  let rows = wardrobeSkinRows(s); assert.equal(rows.length, 15);
  const blade = rows.find((r) => r.type === 'salvage-blade')!; assert.equal(blade.equipped, true); assert.deepEqual(blade.skins.map((k) => [k.name, k.owned]), [['?', false], ['?', false], ['?', false]], 'locked: how many, not their look');
  grantSkin(s, 'crystalline:salvage-blade'); rows = wardrobeSkinRows(s);
  assert.deepEqual(rows.find((r) => r.type === 'salvage-blade')!.skins.map((k) => k.name), ['Crystalline Salvage Blade', '?', '?']);
  assert.equal(wardrobeWear(s, 'salvage-blade', 'jitte:salvage-blade').ok, false, 'a locked skin cannot be worn');
  const meta = JSON.parse(read('../assets/wayfarer/rogue-v2.json')), file = fs.readFileSync(new URL('../assets/wayfarer/rogue-v2.bin', import.meta.url));
  const asset = decodeCloseViewHero(meta, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)), st = createWardrobePose(asset);
  const gear = () => { assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true })); return st.gearVertices.slice(0, st.gearFloats); };
  const plain = gear(); assert.equal(wardrobeWear(s, 'salvage-blade', 'crystalline:salvage-blade').ok, true); const worn = gear();
  assert.notDeepEqual(worn, plain, 'the preview changes at once'); assert.equal(st.gear.skin, 'crystalline:salvage-blade'); assert.match(st.heldKey, /crystalline:salvage-blade/, 'the framing is measured again');
  wardrobeWear(s, 'salvage-blade', ''); assert.deepEqual(gear(), plain, 'Default puts it back');
  const before = JSON.stringify(s), tried = wardrobeTryOn(s, 'verge-cleaver');
  assert.equal(tried.equipment.primary.id, 'primary-verge-cleaver'); assert.equal(JSON.stringify(s), before, 'the save untouched'); assert.equal(wardrobeTryOn(s, 'salvage-blade'), s, 'the equipped type is itself');
  assert.ok(poseWardrobe(st, tried, { nowMs: 500, reducedMotion: true })); assert.equal(st.gear.profile, 'verge-cleaver');
  // forms: the suit on the imported hero; Ember Form and the robot as their own models
  assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true, form: { kind: 'playerPowerSuit', scale: 1 } })); assert.equal(st.native, ''); assert.equal(st.input.powerSuit, true);
  assert.ok(poseWardrobe(st, s, { nowMs: 500, reducedMotion: true, form: { kind: 'playerEmberForm', scale: 1.3 } })); assert.match(st.native, /^playerEmberForm/); assert.ok(st.gearFloats > 0);
  const main = read('../src/main.ts'); assert.match(main, /form: \(\) => closeViewPlayerForm\(game\), persist: \(\) => persistSoon\(\)/);
});

test('in the game: a crossing\'s cache is laid on load, opens to a skin, writes the Journal and stays opened', async () => {
  const { Game } = await import('../src/game.ts');
  const seed = 'CACHES'; let c = null;
  for (let r = 2; r < 60 && !c; r++) for (let x = -r; x <= r && !c; x++) for (const y of [r - Math.abs(x), Math.abs(x) - r]) { const id = `dungeon:${seed}:g1:${x}:${y}:room`; if (cacheInCrossing(seed, id)) { c = { id, rx: x, ry: y }; break; } }
  const s = freshSave(); s.seed = seed; s.session.activeDungeonId = c.id; s.session.dungeonReturn = { rx: c.rx, ry: c.ry, x: 16, y: 16 };
  const g = new Game(s, 0); g.loadArea('dungeon', false); const o = g.map.objects.find((q) => q.kind === 'wardrobeCache');
  assert.ok(o, 'laid in the crossing'); g.enemies = []; Object.assign(g.player, { x: o.x, y: o.y + .2 });
  const r = g.interact('open', o.id); assert.ok(r.ok && r.first && r.skin, r.message);
  assert.ok(s.narrative.journal.some((j) => j.title === 'The Wardrobe')); assert.ok(ownsSkin(s, r.skin.id));
  g.loadArea('dungeon', false); assert.equal(g.map.objects.filter((q) => q.kind === 'wardrobeCache').length, 0, 'not laid again once opened');
});

// Step 3: the Wraithsteel set.
const WRAITH_PROFILES: Record<string, string[]> = { 'salvage-blade': ['salvage-blade', 'melee'], 'cinder-pike': ['cinder-pike'], 'verge-cleaver': ['verge-cleaver'], 'iron-fists': ['fist', 'fistCharge'], 'fourfold-daggers': ['fourfold-daggers'], 'quandrix-staff': ['quandrix-staff'],
  'spark-coil': ['spark-coil', 'emitter'], 'needle-caster': ['needle-caster', 'emitter'], 'lumen-spindle': ['lumen-spindle', 'emitter'], 'rift-bombard': ['rift-bombard', 'emitter'], hammerfall: ['hammer', 'emitter'], 'great-sweep': ['great-sweep', 'mirage'],
  'aether-orrery': ['orrery-tap', 'orrery-release'], blunderbuss: ['blunderbuss', 'emitter'], carbine: ['carbine', 'emitter'] };
const lum = (r: number, g: number, b: number) => .3 * r + .59 * g + .11 * b;

test('Wraithsteel: one rare skin for each of the fifteen types, after the step-2 skins; tools keep Standard View', () => {
  const W = COSMETICS.filter((c) => c.set === 'wraithsteel' && c.type !== 'armour'); // the weapon and tool skins (the Wraith armour, step 5, is tested in wraith-armour.test.ts)
  assert.deepEqual(W.map((c) => c.type), COSMETIC_TYPES.map((t) => t.id));
  assert.deepEqual(COSMETICS.slice(0, 16).map((c) => c.set), [...Array(15).fill('crystalline'), 'salvage'], 'the step-2 table order is unchanged');
  for (const c of W) { assert.equal(c.id, `wraithsteel:${c.type}`); assert.equal(c.rarity, 'rare'); assert.equal(c.close.palette, 'wraithsteel'); assert.equal(c.close.shape, null, 'a material, not a new mesh'); }
  for (const c of W) if (COSMETIC_TYPES.find((t) => t.id === c.type)!.slot === 'secondary') assert.equal(c.std, null, `${c.id}: no Standard View change for tools`);
  assert.ok(W.find((c) => c.type === 'salvage-blade')!.std.bar && W.find((c) => c.type === 'cinder-pike')!.std.pike && W.find((c) => c.type === 'quandrix-staff')!.std.staff);
});

test('Wraithsteel: every skin inside its cap, baked once, near-black iron with a faint ghost-green seam glow that is an existing emissive colour', () => {
  const glow = [0xaa / 255, 0xb7 / 255, 0xaa / 255].map(Math.fround);
  assert.ok(CLOSE_VIEW_ACTOR_LOOK.emissive.includes(0xaab7aa), 'the seam glow is a colour the renderer already lights: no new shader colour');
  for (const c of COSMETICS.filter((q) => q.set === 'wraithsteel' && q.type !== 'armour')) for (const p of WRAITH_PROFILES[c.type]) {
    const base = heroGearParts(p), skinned = heroGearParts(p, c.id), twin = ['fist', 'fistCharge', 'fourfold-daggers'].includes(p), n = skinBakeCount();
    assert.ok(triangleCount(skinned) <= (twin ? 48 : 96) && triangleCount(skinned) >= triangleCount(base), `${c.id} on ${p}: ${triangleCount(skinned)}`);
    if (['verge-cleaver', 'rift-bombard', 'great-sweep', 'orrery-tap', 'orrery-release'].includes(p)) assert.equal(triangleCount(skinned), triangleCount(base), `${p}: recoloured only`);
    for (let i = 0; i < 5; i++) assert.equal(heroGearParts(p, c.id), skinned); assert.equal(skinBakeCount(), n, `${c.id} on ${p}: baked once`);
    let dark = 0, lit = 0, all = 0;
    for (const q of skinned) for (let i = 0; i < q.mesh.length; i += 9) {
      assert.ok([0, 1, 2, 3, 4, 5].every((k) => Number.isFinite(q.mesh[i + k])));
      const rgb = [q.mesh[i + 6], q.mesh[i + 7], q.mesh[i + 8]]; all++;
      if (rgb.every((v, k) => Math.abs(v - glow[k]) < 1e-6)) { lit++; continue; }
      if (lum(rgb[0], rgb[1], rgb[2]) < .34) dark++; // blackened iron, its sheen included
      for (const e of CLOSE_VIEW_ACTOR_LOOK.emissive) { const E = [(e >> 16) / 255, ((e >> 8) & 255) / 255, (e & 255) / 255]; assert.ok(Math.abs(rgb[0] - E[0]) + Math.abs(rgb[1] - E[1]) + Math.abs(rgb[2] - E[2]) > .03, `${c.id}: no accidental glow`); }
    }
    assert.equal(dark + lit, all, `${c.id} on ${p}: every vertex blackened iron or the seam glow`);
    assert.ok(dark / all >= .5, `${c.id} on ${p}: mostly dark (${dark}/${all})`);
  }
  // clearly not Crystalline: the same profile, much darker
  for (const t of ['salvage-blade', 'cinder-pike', 'iron-fists', 'carbine']) { const p = WRAITH_PROFILES[t][0];
    const mean = (parts: any[]) => { let L = 0, n = 0; for (const q of parts) for (let i = 0; i < q.mesh.length; i += 9) { L += lum(q.mesh[i + 6], q.mesh[i + 7], q.mesh[i + 8]); n++; } return L / n; };
    assert.ok(mean(heroGearParts(p, `wraithsteel:${t}`)) < mean(heroGearParts(p, `crystalline:${t}`)) - .25, `${t}: darker than Crystalline`); }
  // the held tools keep their own share exactly
  const out = new Float32Array(400 * 30);
  for (const [kind, skin, tris] of [['great-sweep', 'wraithsteel:great-sweep', GREAT_SWEEP_HELD_TRIANGLES], ['orrery', 'wraithsteel:aether-orrery', ORRERY_HELD_TRIANGLES]] as const)
    assert.equal(writeCloseViewHeldTool(out, 0, { offhand: kind, offhandSocket: I4, offhandSkin: skin, clock: 0, still: true }) / 30, tris, kind);
});

test('Wraithsteel: in the caches\' pool, found and counted; adding it moves no cache', () => {
  // every rare skin (31) comes out of rare caches, then the two armour skins (any unowned skin once the rare pool is empty); no duplicates
  const t = journey('WRAITH'), seen = new Set<string>();
  for (let i = 0; i < COSMETICS.length; i++) seen.add(openWardrobeCache(t, { kind: 'wardrobeCache', site: `w${i}`, rarity: 'rare' }).skin.id);
  assert.equal(seen.size, 33); for (const c of COSMETICS.filter((q) => q.set === 'wraithsteel')) assert.ok(seen.has(c.id), `${c.id} drops`);
  assert.deepEqual(cosmeticsFound(t), { found: 33, total: 33 });
  // the pool of an unopened cache holds Wraithsteel, and the choice is deterministic by seed and site
  const s = journey('WRAITH'); let hit = '';
  for (let i = 0; i < 200 && !hit; i++) { const k = cacheSkin(s, `site${i}`, 'rare')!; if (k.set === 'wraithsteel') hit = `site${i}`; }
  assert.ok(hit, 'a cache can give Wraithsteel'); assert.equal(cacheSkin(journey('WRAITH'), hit, 'rare')!.id, cacheSkin(s, hit, 'rare')!.id);
  const one = openWardrobeCache(s, { kind: 'wardrobeCache', site: hit, rarity: 'rare' }); assert.equal(one.skin.set, 'wraithsteel'); assert.match(one.message, /Wraithsteel .*1 of 33 found/);
  // placement reads only the rarities in use (rare was already), so which crossings and sections hold caches is unchanged
  assert.equal(WARDROBE_CACHE.key, 'wardrobe-cache:v1');
  const ids = []; for (let rx = -10; rx <= 10; rx++) for (let ry = -10; ry <= 10; ry++) ids.push(`dungeon:S:g4:${rx}:${ry}:keep`);
  const rolls = ids.map((id) => cacheInCrossing('PIN', id)).join(), worlds = ids.map((_, i) => cacheInSection('PIN', i % 21 - 10, Math.floor(i / 21) - 10)).join();
  assert.equal(rolls, ids.map((id) => cacheInCrossing('PIN', id)).join()); assert.ok(rolls.includes('rare') && worlds.includes('rare')); // (veryRare sites appear once an armour skin exists: crystal-armour.test.ts)
  // wearing it: Standard View colour only (a dark bar), the staff tinted only when worn
  grantAllCosmetics(s, 'wraithsteel'); s.equipment.primary = typeItem('verge-cleaver');
  assert.equal(stdWeaponLook(s).bar, COSMETICS.find((c) => c.id === 'wraithsteel:verge-cleaver')!.std.bar);
  s.equipment.primary = typeItem('quandrix-staff'); assert.ok(quandrixStaffColors(stdWeaponLook(s).staff)); wearSkin(s, 'quandrix-staff', ''); assert.equal(quandrixStaffColors(stdWeaponLook(s).staff), null);
});

// Pre-publish review (2026-11-28): a crossing cache is laid last, after the thread relic, margin, Surveyor's link and the
// Second Wayfarer's footprints, so it takes a spot around them and moves none of them in an existing journey's crossing.
test('a crossing cache is laid after every other post-generation object, so it moves none of them', () => {
  const game = fs.readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8');
  const line = game.split('\n').find((l) => l.includes('addCrossingCache(this.map,this.save,this.areaId())'))!;
  const at = (s: string) => { const i = line.indexOf(s); assert.ok(i >= 0, s); return i; };
  const cache = at('addCrossingCache(this.map,this.save,this.areaId())');
  for (const before of ['addTornPage(', 'addThreadRelic(', 'addMargin(', 'addSurveyorLink(', 'addSecondFootprints(']) assert.ok(at(before) < cache, `${before} comes first`);
});
