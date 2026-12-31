// Cosmetics (Tim's cosmetics plan, step 2, approved 2026-11-28): skins for the weapons and tools, found in rare Wardrobe caches.
// Presentation only: no rule, stat, damage, reach, generator or quest reads a skin.
//
// A skin belongs to a weapon or tool *type* (the fifteen below), not to a copy, so it carries over through upgrades and new finds:
// the Close View and Standard View look up the type of what is equipped and the skin worn for that type. (A Spark Coil upgraded
// into the Carbine, or a Needle Caster into the Blunderbuss, becomes that other type, because it is drawn as that weapon.)
//
// Save: save.wayfarer.cosmetics = { owned: [skinId...], worn: { <type>: skinId }, caches: { <site>: { state, ... } } }, absent until
// the first find or a world cache is recorded; additive at
// schema 14, normalised by ensureCosmetics (from freshSave and migrateSave), unknown fields kept, unknown skin ids dropped, and a
// worn skin that is not owned or not for that type dropped (the type then wears its default).
//
// The Wardrobe caches (rare finds, no quests): placed after generation, seeded by the versioned key WARDROBE_CACHE.key, so no
// generator output changes. In a dungeon, an ordinary crossing holds a cache by its own hash (the Torn Pages' pattern: laid on
// every load, from the seed and the crossing's id); in the open world, a section seen for the first time from now on may hold one
// (the Watcher's pattern: recorded in the save the first time, so ground seen before is never changed). Each cache opens to one
// skin of its rarity the Wayfarer does not own yet, chosen by the seed and the cache's site; skins of types the Wayfarer does not
// use still drop. Pure rules: no DOM, no GL.
import { hashSeed } from './random.js?v=r1553-ee8dbe71eb6b';
import { weaponKey, toolKey, primaryCarryKind } from './items.js?v=r1553-ee8dbe71eb6b';
import { asceticWorn, ASCETIC_BODY } from './ascetic-headdress.js?v=r1553-ee8dbe71eb6b'; // the Ascetic's Headdress: the body it makes while worn (2026-11-30)
import { relicBodyLook } from './relic-armor-looks.js?v=r1553-ee8dbe71eb6b'; // the relic armour's looks (2026-12-24)
import { skinOverAscetic } from './body-types.js?v=r1553-ee8dbe71eb6b'; import { HEAD_PIECES_STD } from './head-pieces.js?v=r1553-ee8dbe71eb6b'; // the body types' precedence (2026-12-27)
import { BOSS_SKIN_IDS, BOSS_SKIN_LOOKS, BOSS_SKIN_SHADE_FROM, BOSS_SKIN_STD, bossKitName } from './boss-skin-looks.js?v=r1553-ee8dbe71eb6b'; // the boss armour skins' looks (2026-12-27)
import { BOSS_HELMET_IDS, BOSS_HELMETS } from './boss-helmet-looks.js?v=r1553-ee8dbe71eb6b'; // the boss helmets (2026-12-27)
import { FORGE_SKIN_SHADE_FROM, FORGE_ARMOUR_LOOKS, FORGE_ARMOUR_IDS } from './forge-skin-looks.js?v=r1553-ee8dbe71eb6b'; // the Boss Forge's armour skins (2026-12-29)
export { FORGE_SKIN_SHADE_FROM, FORGE_ARMOUR_LOOKS, FORGE_ARMOUR_IDS };

// The fifteen weapon and tool types (items.ts weaponKey / toolKey), in the Wardrobe's order. `item`: a stand-in the game's own
// lookups recognise (the Wardrobe's try-on uses it to show a skin on a type that is not equipped).
export const COSMETIC_TYPES = Object.freeze([
  ['salvage-blade', 'Salvage Blade', 'primary', 'salvage-blade'],
  ['cinder-pike', 'Cinder Pike', 'primary', 'primary-cinder-pike'],
  ['verge-cleaver', 'Verge Cleaver', 'primary', 'primary-verge-cleaver'],
  ['iron-fists', 'Iron Fists', 'primary', 'primary-iron-fists'],
  ['fourfold-daggers', 'Fourfold Daggers', 'primary', 'primary-fourfold-daggers'],
  ['quandrix-staff', 'Quandrix Staff', 'primary', 'primary-quandrix-staff'],
  ['spark-coil', 'Spark Coil', 'secondary', 'spark-coil'],
  ['needle-caster', 'Needle Caster', 'secondary', 'secondary-needle-caster'],
  ['lumen-spindle', 'Lumen Spindle', 'secondary', 'secondary-lumen-spindle'],
  ['rift-bombard', 'Rift Bombard', 'secondary', 'secondary-rift-bombard'],
  ['hammerfall', 'Hammerfall', 'secondary', 'secondary-hammerfall'],
  ['great-sweep', 'Great Sweep', 'secondary', 'secondary-great-sweep'],
  ['aether-orrery', 'Aether Orrery', 'secondary', 'secondary-aether-orrery'],
  ['blunderbuss', 'Blunderbuss', 'secondary', 'secondary-blunderbuss'],
  ['carbine', 'Carbine', 'secondary', 'secondary-carbine'],
].map(([id, name, slot, item]) => Object.freeze({ id, name, slot, item: Object.freeze({ id: item, name, slot }) })));
// The body (cosmetics step 4, Tim 2026-11-28): one more worn slot, `armour`, for skins of the Wayfarer's whole body, worn over
// whatever armour is equipped (the armour item does not change the look, so it is the body's appearance alone). Not a weapon or
// tool type: nothing is equipped for it and nothing is tried on; the Wardrobe shows it as its own Armour row.
// The head (Tim 2026-12-24, suit-looks.ts): one more body slot, `head`, for a look that replaces the Wayfarer's head (the crystal mask),
// worn with any armour skin and in the robot and the power suit (suit-looks.ts decides where it shows). Its own Wardrobe row.
export const COSMETIC_BODY_TYPES = Object.freeze([Object.freeze({ id: 'armour', name: 'Armour', slot: 'body', item: null }), Object.freeze({ id: 'head', name: 'Head', slot: 'body', item: null })]);
const TYPE_BY_ID = Object.freeze(Object.fromEntries([...COSMETIC_TYPES, ...COSMETIC_BODY_TYPES].map((t) => [t.id, t])));
export const cosmeticType = (id) => (Object.hasOwn(TYPE_BY_ID, id) ? TYPE_BY_ID[id] : null);

// How rare each skin is, and where its caches lie. `dungeon`: an ordinary crossing `minDepth` or more sections from Ember Refuge
// holds a cache of this rarity with `chance`, plus `deepBonus` for each Reading band past the first (the Torn Pages' bands,
// lore.ts READING_BANDS); `world`: a section seen for the first time, `minDepth` or more from the Refuge, with `chance`. A rarity
// with no skin in COSMETICS places no caches. Weapon and tool skins are `rare` (Tim, 2026-11-28: "you start plain and find them
// slowly"). `veryRare` is the hook for the armour skins (steps 4 and 5): rarer, and farther from the Refuge.
export const COSMETIC_RARITY = Object.freeze({
  rare: Object.freeze({ label: 'Rare', dungeon: Object.freeze({ chance: .03, deepBonus: .01, minDepth: 2 }), world: Object.freeze({ chance: .008, minDepth: 2 }) }),
  veryRare: Object.freeze({ label: 'Very rare', dungeon: Object.freeze({ chance: .012, deepBonus: .006, minDepth: 8 }), world: Object.freeze({ chance: .003, minDepth: 10 }) }),
});
export const COSMETIC_RARITY_ORDER = Object.freeze(['veryRare', 'rare']); // the rarer is rolled first; a site holds at most one cache

// The sets. `close`: the Close View recipe (close-view-skins.ts): `palette` names a palette in CLOSE_VIEW_SKIN_PALETTES there,
// `shape` a shape override (a mesh made for the skin, within the type's triangle cap). `std`: the Standard View look: `bar` the
// plain bar's colour, `pike`/`staff` colour overrides for those drawings, `jitte` the Jitte's rects; tools have none (Tim:
// "no Standard View drawings for tools").
export const COSMETIC_SETS = Object.freeze({
  crystalline: Object.freeze({ id: 'crystalline', name: 'Crystalline', blurb: 'Pale prismatic crystal grown along the blade, haft or barrel, lit softly from within.' }),
  salvage: Object.freeze({ id: 'salvage', name: 'Salvaged', blurb: 'Old shapes the Corridor kept.' }),
  wraithsteel: Object.freeze({ id: 'wraithsteel', name: 'Wraithsteel', blurb: 'Blackened iron with smoky edges and a faint cold glow along the seams.' }),
  gnomonGlass: Object.freeze({ id: 'gnomonGlass', name: 'Gnomon Glass', blurb: 'Warm fused-sand glass, amber to sun-gold, a sliver of shadow turning inside it.' }),
});
const CRYSTAL_STD = Object.freeze({
  bar: '#bfe6f5',
  pike: Object.freeze({ outline: '#1a2433', shaft: '#a9c7dc', wrap: '#4a5e74', collar: '#6f8aa6', iron: '#eaf6fc', ember: '#7fe7ff', glow: '#9fe9ff' }),
  staff: Object.freeze({ staff: '#a8c4dc', wrap: '#4a5e74', metal: '#dfeef8' }),
});
const crystalStd = (type) => cosmeticType(type)?.slot !== 'primary' ? null : type === 'cinder-pike' ? Object.freeze({ pike: CRYSTAL_STD.pike }) : type === 'quandrix-staff' ? Object.freeze({ staff: CRYSTAL_STD.staff }) : Object.freeze({ bar: CRYSTAL_STD.bar });
// Wraithsteel (step 3): colour only in Standard View: a near-black bar; the pike and the staff blackened, the pike's point lit
// with the seams' cold ghost-green (close-view-skins.js?v=r1553-ee8dbe71eb6b's Wraithsteel light, 0xaab7aa).
const WRAITH_STD = Object.freeze({
  bar: '#4a5462', // dark blue-grey iron, still clear of the body's dark coat
  pike: Object.freeze({ outline: '#07080a', shaft: '#2c3038', wrap: '#15181c', collar: '#4a5361', iron: '#3b434f', ember: '#aab7aa', glow: '#b9d6c4' }),
  staff: Object.freeze({ staff: '#2c3038', wrap: '#15181c', metal: '#5a6474' }),
});
const setStd = (S, type) => cosmeticType(type)?.slot !== 'primary' ? null : type === 'cinder-pike' ? Object.freeze({ pike: S.pike }) : type === 'quandrix-staff' ? Object.freeze({ staff: S.staff }) : Object.freeze({ bar: S.bar });
// ---- the Wraith armour (step 5): its own block, in the Wraithsteel set (step 3 adds the set's weapon and tool skins) ----
// Tim 2026-11-28: "a flowing black cloak and robe and hood... it covers their whole body, so they kind of look like a wraith. You can
// still see their weapons and arms when they shoot". `close.kit`: close-view-player-forms.ts CLOSE_VIEW_WRAITH_KIT (a slim coat
// to near the ankles fitted to each body, open between the legs, the hood with its drape; no more triangles than the standard kit; her braid tucked
// under the hood); `close.shade` 2: the hero shader's near-black cloth with a faint cool rim over the whole body but the hands, the
// face dark in the hood with a faint glow of the eyes. `std.armour.robe`: the Standard View robe and hood (renderer.ts STD_WRAITH).
const WRAITH_ARMOUR = Object.freeze([
  Object.freeze({ id: 'wraithsteel:armour', name: 'Wraith armour', set: 'wraithsteel', type: 'armour', rarity: 'veryRare',
    close: Object.freeze({ kit: 'wraith', shade: 2 }),
    std: Object.freeze({ armour: Object.freeze({ robe: Object.freeze({ cloth: '#16181c', fold: '#0f1013', rim: '#2e3946', hood: '#131418', face: '#060607', eye: '#9fc4cc', cuff: '#262b32', hand: '#d9b08a' }) }) }) }),
]);
// Gnomon Glass (2026-12-28, Tim: "Gnomon Glass becomes a weapon skin"): palette only, as Crystalline is, one for each weapon (the
// primary slot); made at the Wardrobe from the Gnomon's Gnomon Glass (boss-skins.ts BOSS_SKIN_RECIPES), never found in a cache (not in
// COSMETICS). Standard View: the bar in warm glass gold, the pike and the staff in amber glass with a gold glow.
const GLASS_STD = Object.freeze({
  bar: '#f0c46a',
  pike: Object.freeze({ outline: '#3a2410', shaft: '#c8904a', wrap: '#6a4a9a', collar: '#b47a36', iron: '#ffe6b0', ember: '#ffd25a', glow: '#ffd27a' }),
  staff: Object.freeze({ staff: '#c8904a', wrap: '#6a4a9a', metal: '#ffe6b0' }),
});
export const COSMETIC_GLASS = Object.freeze(COSMETIC_TYPES.filter((t) => t.slot === 'primary').map((t) => Object.freeze({ id: `gnomon-glass:${t.id}`, name: `Gnomon Glass ${t.name}`, set: 'gnomonGlass', type: t.id, rarity: 'crafted', from: 'gnomon',
  close: Object.freeze({ palette: 'gnomonGlass', shape: null }), std: setStd(GLASS_STD, t.id) })));
// Sunglass (the Boss Forge, phase 2, 2026-12-28): palette only, one for every weapon and tool type, made by Sela at the Boss Forge
// from Gnomon Glass (boss-forge.ts FORGE_RECIPES 'sunglass:<type>', granted with grantSkin), never found in a cache (not in
// COSMETICS) and not offered at the Wardrobe until made (wardrobe.ts lists one only once owned). Clear noon glass, where Gnomon
// Glass is amber: near-white at the tip, pale straw at the grip, its facets leaning to sky blue or rose. Standard View: the bar in
// pale sunlit glass, the pike and the staff in clear straw glass with a white point.
const SUNGLASS_STD = Object.freeze({
  bar: '#fff1c8',
  pike: Object.freeze({ outline: '#3a3220', shaft: '#e6d9ad', wrap: '#7fa8c8', collar: '#d6c48c', iron: '#ffffff', ember: '#ffc35a', glow: '#ffe9a8' }),
  staff: Object.freeze({ staff: '#e6d9ad', wrap: '#7fa8c8', metal: '#ffffff' }),
});
export const COSMETIC_FORGED = Object.freeze(COSMETIC_TYPES.map((t) => Object.freeze({ id: `sunglass:${t.id}`, name: `Sunglass ${t.name}`, set: 'sunglass', type: t.id, rarity: 'forged', from: 'gnomon',
  close: Object.freeze({ palette: 'sunglass', shape: null }), std: setStd(SUNGLASS_STD, t.id) })));
// The Boss Forge's art skins (phase 3, 2026-12-29): palette and accent only, made by Sela at the Boss Forge (boss-forge.ts FORGE_RECIPES,
// granted with grantSkin), never found in a cache and listed in the Wardrobe only once made. Gilt (the Errata's Gilt Leaf): a weapon
// skin for each weapon (the primary slot) in beaten leaf-gold over red bole, its light the existing gold emissive; and Gilt armour.
// Mason's Hod armour (the Wallwright's Mortar Keystone): mortar-grey cloth, a brick-red accent and a trowel-steel lens. Lamplighter
// armour (the Kitefather's Kite Silk): night-blue silk, a lamp-amber accent and lens. The armour skins keep the Wayfarer's own cut and
// kit (close.kit ''): Close View recolours the cloth by its own light and shade (close.shade, forge-skin-looks.ts forgeSkinGlsl;
// close-view-hero-gl.ts u_body FORGE_SKIN_SHADE_FROM..), Standard View draws the suit's rects in the look's colours (std.armour.suit,
// renderer.js?v=r1553-ee8dbe71eb6b's suit drawing, as Callow's suit). No triangle is added in either view.
const GILT_STD = Object.freeze({
  bar: '#e8c25a',
  pike: Object.freeze({ outline: '#3a1e10', shaft: '#b8862e', wrap: '#7a2a20', collar: '#d6a640', iron: '#fff0b8', ember: '#ffd25a', glow: '#ffe08a' }),
  staff: Object.freeze({ staff: '#b8862e', wrap: '#7a2a20', metal: '#fff0b8' }),
});
export const COSMETIC_FORGED_ART = Object.freeze([
  ...COSMETIC_TYPES.filter((t) => t.slot === 'primary').map((t) => Object.freeze({ id: `gilt:${t.id}`, name: `Gilt ${t.name}`, set: 'gilt', type: t.id, rarity: 'forged', from: 'errata',
    close: Object.freeze({ palette: 'gilt', shape: null }), std: setStd(GILT_STD, t.id) })),
  ...FORGE_ARMOUR_IDS.map((k, i) => { const L = FORGE_ARMOUR_LOOKS[k]; return Object.freeze({ id: L.id, name: L.name, set: L.set, type: 'armour', rarity: 'forged', from: L.from,
    close: Object.freeze({ kit: '', shade: FORGE_SKIN_SHADE_FROM + i }), std: Object.freeze({ armour: Object.freeze({ suit: L.std }) }) }); }),
]);
export const forgedSkin = (id) => COSMETIC_FORGED.some((c) => c.id === id) || COSMETIC_FORGED_ART.some((c) => c.id === id);
// Every skin: id, name, set, type, rarity, Close View recipe, Standard View look (null: unchanged there).
export const COSMETICS = Object.freeze([
  ...COSMETIC_TYPES.map((t) => Object.freeze({ id: `crystalline:${t.id}`, name: `Crystalline ${t.name}`, set: 'crystalline', type: t.id, rarity: 'rare',
    close: Object.freeze({ palette: 'crystalline', shape: t.id === 'great-sweep' ? 'crystalStub' : null }), std: crystalStd(t.id) })),
  // The Jitte (Tim, 2026-11-28): the Standard View's former Salvage Blade drawing (renderer.ts SALVAGE_BLADE_STD), now a skin you
  // find; in Close View a matching jitte: a round rod with a snapped hook beside it.
  Object.freeze({ id: 'jitte:salvage-blade', name: 'the Jitte', set: 'salvage', type: 'salvage-blade', rarity: 'rare', close: Object.freeze({ palette: null, shape: 'jitte' }), std: Object.freeze({ jitte: true }) }),
  // Wraithsteel (Tim's cosmetics plan, step 3): one for each type, after the step-2 skins (table order is the caches' pick order).
  ...COSMETIC_TYPES.map((t) => Object.freeze({ id: `wraithsteel:${t.id}`, name: `Wraithsteel ${t.name}`, set: 'wraithsteel', type: t.id, rarity: 'rare',
    close: Object.freeze({ palette: 'wraithsteel', shape: null }), std: setStd(WRAITH_STD, t.id) })),
  // ---- the armour skins (steps 4 and 5): the body's own slot, `veryRare` ----
  // Crystalline armour (step 4, Tim 2026-11-28: "their forearms should merge into crystal... other kind of crystal coupits on
  // there... maintain the similar svelte profile"). `close.kit`: the Close View overlay drawn in place of the standard kit
  // (close-view-player-forms.ts CLOSE_VIEW_CRYSTAL_KIT: the pack kept, crystal at the collarbones, shoulders, elbows and hips,
  // crystal greaves; no more triangles than the standard kit); `close.shade`: the hero shader's body look (close-view-hero-gl.ts:
  // 1 the forearms and hands crystal from the elbow, merging by their skin weights, and a faint crystalline sheen elsewhere).
  // `std.armour`: the Standard View marks (renderer.ts: crystal forearms, hands and shoulder marks inside the sprite's outline).
  Object.freeze({ id: 'crystalline:armour', name: 'Crystalline armour', set: 'crystalline', type: 'armour', rarity: 'veryRare',
    close: Object.freeze({ kit: 'crystal', shade: 1 }),
    std: Object.freeze({ armour: Object.freeze({ arm: '#8fc7e6', armLit: '#c9ecfb', hand: '#e6f7ff', shoulder: '#d6f1fc', prism: '#f1ddf6', edge: '#5d8fb0' }) }) }),
  ...WRAITH_ARMOUR,
  // The crystal mask (Tim 2026-12-24: "your head will just be replaced with a crystal... a mask structure... a skin that we can
  // unlock... for the wardrobe"): the head's slot, `veryRare` as the armour skins are, so a very rare Wardrobe cache (and a hunted
  // one, region-leads.ts RELIC_LEADS.skins) may hold it; the Psychic Crystal may also drop it (suit-looks.ts CRYSTAL_MASK_DROP).
  // `close.head`: the head overlay (crystal-mask-model.ts); `std.head`: the Standard View crystal (suit-looks-view.ts).
  Object.freeze({ id: 'crystal-mask:head', name: 'Crystal mask', set: 'crystalline', type: 'head', rarity: 'veryRare',
    close: Object.freeze({ head: 'crystalMask' }),
    std: Object.freeze({ head: Object.freeze({ pale: '#cdeaf8', deep: '#5f93c4', edge: '#2e4f73', shard: '#e6d9f7', eye: '#f4fbff' }) }) }),
]);
// ---- the story's skins: given by a story's end, never by a cache (not in COSMETICS: the caches' pools, "N of M found" and the
// cache tables leave them out); owned and worn like any other skin. `from`: what gives it. The Wardrobe lists one only once owned.
// Callow's suit (Tim 2026-12-08): the end of the Second Wayfarer's trail (second-wayfarer.ts: Wenna Callow, of Larrow Ford, found
// beside the folded suit she bought second-hand). "A red and white Wayfarer suit... different markings and colours and patterns...
// the Wayfarer could have a different mask too... just a cosmetic." The Wayfarer's own cut and silhouette, the cloth in another
// dye: deep red, with bone-white banding, and (Tim, the same day: "the masks should just be different. It's like a different
// technology") a mask of another make. `close.kit` 'callow' (close-view-player-forms.ts CLOSE_VIEW_CALLOW_KIT): the standard
// kit's cut in bone and red, the pack kept, and a faceted bone-white faceplate with a red stripe down its ridge to one dark slit
// across the eyes, a red bar down each cheek and filter vents at the mouth, in the standard kit's triangle budget. `close.shade` 4 (close-view-hero-gl.ts
// callowCloth): the cloth deep red with a bone chevron banding through it, the leather and gloves bone white, the hood red.
// `std.armour.suit`: the Standard View sprite (renderer.ts drawCallowStd): a red body with a bone yoke, chevron and belt band,
// the red hood, and the same faceplate: a bone plate with a stepped point at the chin, the red brow stripe, the dark slit, the vents. Nothing added to a frame.
export const CALLOW_SUIT = 'callow:armour';
export const CALLOW_SUIT_LOOK = Object.freeze({
  red: '#8c1c22', redDark: '#5c1116', bone: '#e8e0cf', boneShade: '#bfb49d', hood: '#6e161b', mask: '#ece6d8', mark: '#b3202a', eye: '#2a0b0d', boot: '#3b1a17',
  // the Close View shader's colours (linear 0..1; close-view-hero-gl.ts callowSuit reads the same numbers: a test keeps them equal)
  close: Object.freeze({ redLow: Object.freeze([.20, .028, .036]), redHigh: Object.freeze([.56, .085, .095]), bone: Object.freeze([.86, .82, .73]), lens: Object.freeze([.62, .09, .09]) }),
});
// The Likeness (Tim 2026-12-11: the Calcine's Pattern Store, calcine.ts CALCINE.likeness: "shows as a mask on the Wayfarer"): the
// porcelain mask and mantle Dorcas Pyne fires from a warden's mould. Given (and put on) at her hearth; worn and taken off like any
// armour skin. Callow's kit's cut and faceted plate (no new triangles: close-view-player-forms.ts CLOSE_VIEW_LIKENESS_KIT recolours it)
// in white porcelain, a thin red seam down the plate's ridge as the city's joins have; `close.shade` 5 (close-view-hero-gl.ts
// likenessGlaze): the cloth glazed white over its own shading, a red seam in the joins, the hood white, the lenses dark.
// `std.armour.suit`: the Standard View sprite (renderer.js?v=r1553-ee8dbe71eb6b's suit drawing) in the same porcelain.
export const LIKENESS_SKIN = 'likeness:armour';
export const LIKENESS_LOOK = Object.freeze({
  body: '#ece8e1', side: '#c9c2b8', band: '#f8f6f2', bandShade: '#d9d2c7', hood: '#e2ddd5', mask: '#fbfaf7', mark: '#9a1c28', eye: '#2a272c', boot: '#b9b1a6',
  // the Close View shader's colours (linear 0..1; close-view-hero-gl.ts likenessGlaze reads the same numbers: a test keeps them equal)
  close: Object.freeze({ low: Object.freeze([.52, .5, .47]), high: Object.freeze([.95, .93, .9]), seam: Object.freeze([.55, .06, .08]), lens: Object.freeze([.07, .06, .07]) }),
});
// The Watcher's Mantle (the Watcher's arc, step 10; watcher-mantle.ts): Through the Gate's gift. "The suit with the face covering gone
// and the open eye where the face was" (docs/narrative-bible.md section 9). Worn as a look at any time; taken up as a form (its powers)
// from the Wardrobe, and while the form lasts it is the body drawn whatever else is worn (bodyLook). `close.kit` 'mantle'
// (close-view-player-forms.ts CLOSE_VIEW_MANTLE_KIT): Callow's cut and plate recoloured (no new triangles): the kit in the Wayfarer's own
// plate and bronze, the plate over the face gone to the dark behind it, and across it one long open eye, lit; `close.shade` 0: the
// Wayfarer's own cloth. `std.armour.suit`: the Standard View sprite in the Wayfarer's green-grey, the face dark, the eye pale.
export const MANTLE_SKIN = 'mantle:armour';
export const MANTLE_LOOK_STD = Object.freeze({ body: '#56604f', side: '#434b3e', band: '#56604f', bandShade: '#4b5445', hood: '#4a5345', mask: '#0b0a10', mark: '#0b0a10', eye: '#ece6ff', boot: '#24231f' });
export const COSMETIC_GIFTS = Object.freeze([
  Object.freeze({ id: CALLOW_SUIT, name: "Callow's suit", set: 'callow', type: 'armour', rarity: 'gift', from: 'second',
    close: Object.freeze({ kit: 'callow', shade: 4 }),
    std: Object.freeze({ armour: Object.freeze({ suit: Object.freeze({ body: CALLOW_SUIT_LOOK.red, side: CALLOW_SUIT_LOOK.redDark, band: CALLOW_SUIT_LOOK.bone, bandShade: CALLOW_SUIT_LOOK.boneShade,
      hood: CALLOW_SUIT_LOOK.hood, mask: CALLOW_SUIT_LOOK.mask, mark: CALLOW_SUIT_LOOK.mark, eye: CALLOW_SUIT_LOOK.eye, boot: CALLOW_SUIT_LOOK.boot }) }) }) }),
  Object.freeze({ id: LIKENESS_SKIN, name: 'The Likeness', set: 'likeness', type: 'armour', rarity: 'gift', from: 'calcine',
    close: Object.freeze({ kit: 'likeness', shade: 5 }),
    std: Object.freeze({ armour: Object.freeze({ suit: Object.freeze({ body: LIKENESS_LOOK.body, side: LIKENESS_LOOK.side, band: LIKENESS_LOOK.band, bandShade: LIKENESS_LOOK.bandShade,
      hood: LIKENESS_LOOK.hood, mask: LIKENESS_LOOK.mask, mark: LIKENESS_LOOK.mark, eye: LIKENESS_LOOK.eye, boot: LIKENESS_LOOK.boot }) }) }) }),
  Object.freeze({ id: MANTLE_SKIN, name: "The Watcher's Mantle", set: 'mantle', type: 'armour', rarity: 'gift', from: 'watcher',
    close: Object.freeze({ kit: 'mantle', shade: 0 }), std: Object.freeze({ armour: Object.freeze({ suit: MANTLE_LOOK_STD }) }) }),
]);
// ---- the crafted skins (Tim 2026-12-27: "defeat one maybe 5 times and you have enough to craft... the armour skin"): made from a
// boss's material at the Wardrobe (boss-skins.ts BOSS_SKIN_RECIPES), never found in a cache (not in COSMETICS: the caches' pools and
// "N of M found" leave them out); owned and worn like any other skin, listed in the Wardrobe from the start with what they need.
// `from`: the boss whose material makes it. `close.kit` boss-skin-kits.ts (merged into relic-armor-kits.ts RELIC_KITS), `close.shade`
// the hero shader's u_body (boss-skin-looks.ts bossSkinGlsl); `close.helm`: it has a helm or circlet that a head piece replaces (its
// `Bare` kit and `stdBare`, suit-looks.ts frameHeadLook); `close.frame`: it also takes the power suit's place (the Foldknight).
export const COSMETIC_CRAFTED = Object.freeze(BOSS_SKIN_IDS.map((id, i) => Object.freeze({ id: `${id}:armour`, name: BOSS_SKIN_LOOKS[id].name, set: id, type: 'armour', rarity: 'crafted',
  from: Object.freeze({ foldknight: 'unfolder', seraph: 'belfry', hoopward: 'hoopwarden' })[id],
  close: Object.freeze({ kit: bossKitName(id), shade: BOSS_SKIN_SHADE_FROM + i, helm: true, frame: id === 'foldknight', ...(id === 'hoopward' ? { body: 'toned', asceticKit: 'bossHoopwardAscetic' } : {}) }), std: Object.freeze({ armour: BOSS_SKIN_STD[id].full }), stdBare: BOSS_SKIN_STD[id].bare, stdAscetic: BOSS_SKIN_STD[id].ascetic })));
// The crafted head pieces (head-pieces.ts; Tim 2026-12-27: form-fitting helmets that reshape the head): the Head row, worn as the
// crystal mask is. `gate` (cosmetic-gate.ts): the Antler Crest is themed on an older monster (the Briar Stag), so only after a town
// 1000 sections out; the Bloomhead (the Lumen Wilds) is open from the start. `close.head`: the head overlay (close-view-player-forms.ts
// CLOSE_VIEW_HEAD_KITS); `std.head`: its Standard View colours and `kind` (suit-looks-view.ts drawHeadLookStd).
export const COSMETIC_HEAD_PIECES = Object.freeze([
  Object.freeze({ id: 'antler-crest:head', name: 'Antler Crest', set: 'antler', type: 'head', rarity: 'crafted', from: 'briarStag', gate: 'far1000', close: Object.freeze({ head: 'antlerCrest' }), std: Object.freeze({ head: Object.freeze({ kind: 'antlerCrest', ...HEAD_PIECES_STD.antlerCrest }) }) }),
  Object.freeze({ id: 'bloomhead:head', name: 'Bloomhead', set: 'bloom', type: 'head', rarity: 'crafted', from: 'lumenWilds', close: Object.freeze({ head: 'bloomhead' }), std: Object.freeze({ head: Object.freeze({ kind: 'bloomhead', ...HEAD_PIECES_STD.bloomhead }) }) }),
]);
// The body type a journey's Wayfarer shows (body-types.ts): the body look's own ('gaunt' the Headdress's, 'toned' the Hoopward harness's).
export const bodyTypeFor = (save) => bodyLook(save).body || 'default';
export const craftedSkin = (id) => COSMETIC_CRAFTED.some((c) => c.id === id) || COSMETIC_HEAD_PIECES.some((c) => c.id === id) || COSMETIC_GLASS.some((c) => c.id === id);
// The boss helmets (boss-helmet-looks.ts, 2026-12-27): head pieces made at the Wardrobe from a beast's material (boss-helmets.ts
// BOSS_HELMET_RECIPES), never found in a cache; `gate` (cosmetic-gate.ts) when only a far town opens the making. `close.head` the head
// kit both views draw in the crystal mask's place (boss-helmet-kits.ts, boss-helmet-view.ts), `std.head` its Standard View colours.
export const COSMETIC_HELMETS = Object.freeze(BOSS_HELMET_IDS.map((id) => { const H = BOSS_HELMETS[id]; return Object.freeze({ id: H.skin, name: H.name, set: id, type: 'head', rarity: 'crafted', from: H.from,
  ...(H.gate ? { gate: H.gate } : {}), ...(H.effect ? { effect: H.effect } : {}), close: Object.freeze({ head: H.kit }), std: Object.freeze({ head: H.std }) }); }));
export const helmetSkin = (id) => COSMETIC_HELMETS.some((c) => c.id === id);
const SKIN_BY_ID = Object.freeze(Object.fromEntries([...COSMETICS, ...COSMETIC_GIFTS, ...COSMETIC_CRAFTED, ...COSMETIC_HEAD_PIECES, ...COSMETIC_HELMETS, ...COSMETIC_GLASS, ...COSMETIC_FORGED, ...COSMETIC_FORGED_ART].map((c) => [c.id, c])));
export const cosmetic = (id) => (typeof id === 'string' && Object.hasOwn(SKIN_BY_ID, id) ? SKIN_BY_ID[id] : null);
export const skinsForType = (type) => [...COSMETICS, ...COSMETIC_GIFTS, ...COSMETIC_CRAFTED, ...COSMETIC_HEAD_PIECES, ...COSMETIC_HELMETS, ...COSMETIC_GLASS, ...COSMETIC_FORGED, ...COSMETIC_FORGED_ART].filter((c) => c.type === type);
export const giftSkin = (id) => COSMETIC_GIFTS.some((c) => c.id === id);

// The caches. `key`: the versioned hash namespace (a new placement rule takes a new version, never a change to this one);
// `recordsMax`: the most site records kept (opened records beyond it are dropped oldest first).
export const WARDROBE_CACHE = Object.freeze({ key: 'wardrobe-cache:v1', name: 'A Wardrobe cache', opened: 'A Wardrobe cache, opened', recordsMax: 512, away: 6,
  readingBands: Object.freeze({ campaign: 6, middle: 18, far: 35 }) /* lore.ts READING_BANDS (a test keeps them equal) */ });

// ---------------------------------------------------------------- the save
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const CACHE_STATES = new Set(['waiting', 'opened']);
// Normalises save.wayfarer.cosmetics in place (ensureWayfarerBody makes save.wayfarer first). Additive, unknown fields kept; absent
// stays absent (a journey that never found a skin stores nothing; `create` makes the record, as the first find does).
export function ensureCosmetics(save, create = false) {
  if (!plain(save)) return save;
  if (save.wayfarer?.cosmetics === undefined && !create) return save;
  if (!plain(save.wayfarer)) save.wayfarer = {};
  const c = plain(save.wayfarer.cosmetics) ? save.wayfarer.cosmetics : {}, owned = [];
  for (const id of Array.isArray(c.owned) ? c.owned : []) if (cosmetic(id) && !owned.includes(id)) owned.push(id);
  const worn = {};
  if (plain(c.worn)) for (const [type, id] of Object.entries(c.worn)) { const s = cosmetic(id); if (s && s.type === type && owned.includes(id)) worn[type] = id; }
  const caches = {};
  if (plain(c.caches)) for (const [site, r] of Object.entries(c.caches)) {
    if (!plain(r) || !CACHE_STATES.has(r.state)) continue;
    const out = { ...r }; if (r.gave !== undefined && !cosmetic(r.gave)) delete out.gave;
    if (r.x !== undefined && !(Number.isFinite(r.x) && Number.isFinite(r.y))) { delete out.x; delete out.y; }
    caches[site] = out;
  }
  const out = { ...c, owned, worn, caches };
  if (c.skinTone !== undefined && !SKIN_TONE_BY_ID.has(c.skinTone)) delete out.skinTone; // an unknown tone (or Natural's '') is dropped: Natural
  if (c.headOverGear !== undefined && typeof c.headOverGear !== 'boolean') delete out.headOverGear; // the head piece over the gear's own head (true or absent: on)
  if (c.maskRolls !== undefined) { const n = Math.floor(Number(c.maskRolls)); if (Number.isFinite(n) && n > 0) out.maskRolls = Math.min(1e6, n); else delete out.maskRolls; } // suit-looks.ts: Psychic Crystal defeats rolled for the crystal mask
  save.wayfarer.cosmetics = out;
  return save;
}
const record = (save) => { const c = save?.wayfarer?.cosmetics; if (!plain(c) || !Array.isArray(c.owned) || !plain(c.worn) || !plain(c.caches)) ensureCosmetics(save, true); return save.wayfarer.cosmetics; };
export const ownsSkin = (save, id) => !!cosmetic(id) && Array.isArray(save?.wayfarer?.cosmetics?.owned) && save.wayfarer.cosmetics.owned.includes(id);
export function grantSkin(save, id) { const s = cosmetic(id); if (!s) return false; const c = record(save); if (c.owned.includes(id)) return false; c.owned.push(id); return true; }
// Wears `id` on its type ('' or null: the type's default). Returns { ok, message }.
export function wearSkin(save, type, id) {
  if (!cosmeticType(type)) return { ok: false, message: 'That cannot wear a skin.' };
  const c = record(save);
  if (!id) { delete c.worn[type]; return { ok: true, message: `${cosmeticType(type).name}: default look.` }; }
  const s = cosmetic(id);
  if (!s || s.type !== type) return { ok: false, message: 'That skin does not fit it.' };
  if (!c.owned.includes(id)) return { ok: false, message: 'That skin has not been found yet.' };
  c.worn[type] = id; return { ok: true, message: `${cosmeticType(type).name}: ${s.name}.` };
}
// The head piece over the gear's head (Tim 2026-12-27: "headpieces will replace the robot's head or the power suit's head or whatever
// headpiece of gear you're wearing... you can turn it on or off"): save.wayfarer.cosmetics.headOverGear, a boolean, absent meaning on
// (additive at schema 14, normalised by ensureCosmetics). On: a boss helmet worn takes the place of the robot's head, the power suit's
// helmet, a crafted skin's helm, the Skull Clamp and the Headdress's gold mask (suit-looks.ts frameHeadLook). Off: the gear's own head shows.
export const headOverGear = (save) => save?.wayfarer?.cosmetics?.headOverGear !== false;
export function setHeadOverGear(save, on) { if (on) { if (plain(save?.wayfarer?.cosmetics)) delete save.wayfarer.cosmetics.headOverGear; } else record(save).headOverGear = false; return { ok: true, message: on ? 'Head piece: over the gear\'s own head.' : 'Head piece: the gear\'s own head shows.' }; }
export const wornSkin = (save, type) => { const id = save?.wayfarer?.cosmetics?.worn?.[type]; return typeof id === 'string' && cosmetic(id)?.type === type ? id : ''; };
// "N of M found" (the Wardrobe).
// The body's look (Close View and Standard View read it each frame): { skin, kit, shade, std }, one frozen object per skin, so a
// lookup costs nothing after the first. BODY_PLAIN: no body skin (the standard kit, the shader's own palette, the plain sprite).
export const BODY_PLAIN = Object.freeze({ skin: '', kit: '', shade: 0, std: null });
let MANTLE_BODY = null; const MANTLE_LOOK = () => (MANTLE_BODY ||= Object.freeze({ skin: MANTLE_SKIN, kit: 'mantle', shade: 0, std: cosmetic(MANTLE_SKIN).std.armour }));
const BODY_LOOKS = new Map(), ASCETIC_OVER = new Map();
// The Ascetic's Headdress (ascetic-headdress.ts ASCETIC_BODY) overrides any armour skin while it is equipped, and only then: the
// gaunt body in rags (her chest wrap: her own kit) and the gold mask; the worn skin comes back the moment it is taken off.
const ASCETIC_LOOKS = Object.freeze({ male: Object.freeze({ skin: ASCETIC_BODY.skin, kit: ASCETIC_BODY.kit.male, shade: ASCETIC_BODY.shade, std: ASCETIC_BODY.std, body: 'gaunt' }),
  female: Object.freeze({ skin: ASCETIC_BODY.skin, kit: ASCETIC_BODY.kit.female, shade: ASCETIC_BODY.shade, std: ASCETIC_BODY.std, body: 'gaunt' }) });
export function bodyLook(save) {
  if (Number(save?.watcher?.mantle?.left) > 0 && save.watcher.mantle.ready === true) return MANTLE_LOOK(); // the Watcher's Mantle taken up (watcher-mantle.ts): its body, whatever else is worn
  const asc = asceticWorn(save), over = asc && skinOverAscetic(wornSkin(save, 'armour')); // body-types.ts: a skin whose body wins over the Headdress's (the Hoopward harness)
  if (asc && !over) return save?.wayfarer?.body === 'female' ? ASCETIC_LOOKS.female : ASCETIC_LOOKS.male;
  // The relic armour worn (relic-armor-looks.ts; save.equipment.armor.relicArmor): after the two bodies above (Tim 2026-12-24: the
  // Ascetic's Headdress always takes precedence; the armour's stats still apply), before any Wardrobe armour skin (it is equipment,
  // as the Headdress is, so it shows what is worn; the Wardrobe skin comes back when it is taken off). One frozen look per id and body.
  const relic = over ? null : relicBodyLook(save); if (relic) return relic;
  const skin = wornSkin(save, 'armour'); if (!skin) return BODY_PLAIN;
  if (over) { let a = ASCETIC_OVER.get(skin); if (!a) { const c = cosmetic(skin); a = Object.freeze({ skin, kit: c.close.asceticKit, shade: Number(c.close.shade) || 0, std: c.stdAscetic || c.std?.armour || null, body: c.close.body || 'default', asceticHead: true }); ASCETIC_OVER.set(skin, a); } return a; } // its own look, the Headdress's gold mask in its helm's place (close.asceticKit)
  let look = BODY_LOOKS.get(skin);
  if (!look) { const c = cosmetic(skin); look = Object.freeze({ skin, kit: typeof c.close?.kit === 'string' ? c.close.kit : '', shade: Number(c.close?.shade) || 0, std: c.std?.armour || null, ...(c.close?.helm ? { helm: true, stdBare: c.stdBare || null } : {}), ...(c.close?.frame ? { frame: true } : {}), ...(c.close?.body ? { body: c.close.body } : {}) }); BODY_LOOKS.set(skin, look); } // helm / frame: a crafted skin's (COSMETIC_CRAFTED)
  return look;
}
// ---------------------------------------------------------------- the skin tone (Tim, 2026-12-24)
// "A character skin tone selector... from white to ash grey to chocolate to charcoal to jet black... blue, pink and red... a pale
// green... so that when you're in the Ascetic's Headdress you can have the skin tone you want. Nothing else about the character will
// change." A choice in the Wardrobe from the start (never found or unlocked). It tints her visible skin only, which is the Headdress's
// gaunt body and her bare head under a head piece (in her own suit the skin is covered); hair, eyes, cloth, armour and masks keep theirs.
// `close`: the tone's mid colour for the hero shader (close-view-hero-gl.ts toneSkin keeps the skin's own light and shade over it);
// `std`: the Standard View skin colour, its lit, shaded, rib and sole colours made from it (skinToneStd). Save:
// save.wayfarer.cosmetics.skinTone (absent: Natural), additive at schema 14, normalised above.
export const SKIN_TONES = Object.freeze([
  ['white', 'White', '#ece6df'], ['pale', 'Pale', '#e3c4a8'], ['ash', 'Ash grey', '#a9a6a1'], ['tan', 'Tan', '#c49268'], ['umber', 'Umber', '#9a6844'],
  ['chocolate', 'Chocolate', '#7a4b2e'], ['charcoal', 'Charcoal', '#4c4846'], ['jet', 'Jet black', '#262321'],
  ['blue', 'Pale blue', '#a9c4e0'], ['pink', 'Pale pink', '#e8b4c0'], ['red', 'Deep red', '#9a2f2a'], ['green', 'Pale green', '#b2d4a8'],
].map(([id, name, hex]) => Object.freeze({ id, name, hex, close: Object.freeze([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)) })));
const SKIN_TONE_BY_ID = new Map(SKIN_TONES.map((t) => [t.id, t]));
export const skinTone = (save) => SKIN_TONE_BY_ID.get(save?.wayfarer?.cosmetics?.skinTone) || null; // null: Natural
export function setSkinTone(save, id) {
  if (id && !SKIN_TONE_BY_ID.has(id)) return { ok: false, message: 'That skin tone is not offered.' };
  if (!id) { if (plain(save?.wayfarer?.cosmetics)) delete save.wayfarer.cosmetics.skinTone; return { ok: true, message: 'Skin tone: Natural.' }; }
  record(save).skinTone = id; return { ok: true, message: `Skin tone: ${SKIN_TONE_BY_ID.get(id).name}.` };
}
// The Close View shader's tone: [r, g, b, on] (one frozen array a tone; NO_TONE for Natural), so the per-frame read allocates nothing.
export const NO_TONE = Object.freeze([0, 0, 0, 0]);
const TONE_VEC = new Map(SKIN_TONES.map((t) => [t.id, Object.freeze([...t.close, 1])]));
export const skinToneVec = (save) => TONE_VEC.get(skinTone(save)?.id) || NO_TONE;
// The Standard View skin colours a tone makes, over a body look's own (ascetic-headdress.ts ASCETIC_BODY.std.ascetic): its skin, a
// lit tint toward white, a shade, the ribs' groove and the soles; every other colour of the look kept. One frozen look a tone and look.
const hex2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
const mixHex = (hex, to, k, mul = 1) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) * mul); return `#${c.map((v, i) => hex2(v + ((to?.[i] ?? v) - v) * k)).join('')}`; };
const STD_TONED = new Map();
export function skinToneStd(look, tone) {
  if (!tone || !look) return look; const key = `${tone.id}`; let byLook = STD_TONED.get(look); if (!byLook) STD_TONED.set(look, byLook = new Map());
  let out = byLook.get(key); if (out) return out;
  out = Object.freeze({ ...look, skin: tone.hex, skinLit: mixHex(tone.hex, [255, 255, 255], .28), skinDark: mixHex(tone.hex, null, 0, .7), rib: mixHex(tone.hex, null, 0, .6), foot: mixHex(tone.hex, null, 0, .62) });
  byLook.set(key, out); return out;
}
export function cosmeticsFound(save) { let n = 0; for (const s of COSMETICS) if (ownsSkin(save, s.id)) n++; return { found: n, total: COSMETICS.length }; }
// The Proving Ground's hook (scratch saves only): every skin owned, and `set` (a COSMETIC_SETS id, optional) worn on every type it has.
export function grantAllCosmetics(save, set = '') {
  for (const s of COSMETICS) grantSkin(save, s.id);
  for (const s of COSMETIC_GIFTS) grantSkin(save, s.id); // the story's skins too (the lab's Wardrobe shows them)
  for (const s of [...COSMETIC_CRAFTED, ...COSMETIC_HEAD_PIECES]) grantSkin(save, s.id); // and the crafted ones
  for (const s of COSMETIC_HELMETS) grantSkin(save, s.id); // and the boss helmets
  if (set) for (const s of COSMETICS) if (s.set === set && s.type !== 'head') wearSkin(save, s.type, s.id); // the crystal mask is owned, not worn: a set's look leaves the head alone
  return save;
}

// ---------------------------------------------------------------- what is equipped, and the skin it wears
// The type of an item in `slot` ('primary' or 'secondary'), or null (a primary the game does not know, a shovel...). Memoised
// per item object, so the per-frame lookups below do no work after the first.
const TYPE_OF = new WeakMap();
export function cosmeticTypeOf(item, slot = item?.slot) {
  if (!item || typeof item !== 'object') return null;
  const memo = TYPE_OF.get(item); if (memo && memo.slot === slot) return memo.type;
  let type = null;
  if (slot === 'primary') { if (primaryCarryKind(item) !== 'melee') { const k = weaponKey(item); type = cosmeticType(k)?.slot === 'primary' ? k : null; } }
  else if (slot === 'secondary') { const k = toolKey(item); type = k && cosmeticType(k)?.slot === 'secondary' ? k : null; }
  TYPE_OF.set(item, { slot, type }); return type;
}
export const equippedType = (save, slot) => cosmeticTypeOf(save?.equipment?.[slot], slot);
export const equippedSkin = (save, slot) => { const t = equippedType(save, slot); return t ? wornSkin(save, t) : ''; };
// The Close View hero gear profiles (close-view-models.ts HERO_GEAR) drawn for the weapon; every other profile is the tool's.
const PRIMARY_PROFILES = new Set(['melee', 'salvage-blade', 'fourfold-daggers', 'cinder-pike', 'verge-cleaver', 'fist', 'fistCharge', 'quandrix-staff', 'drivers-whip', 'sky-hammer', 'sentinel-rig']);
const UNSKINNED_PROFILES = new Set(['', 'shovel-dig', 'iron-shovel-dig']);
// The skin the hero gear profile wears (close-view.ts and the Wardrobe set gear.skin from it each frame: a few lookups, no work).
export function heroGearSkin(save, profile) {
  if (typeof profile !== 'string' || UNSKINNED_PROFILES.has(profile) || !save?.wayfarer?.cosmetics?.worn) return '';
  return equippedSkin(save, PRIMARY_PROFILES.has(profile) ? 'primary' : 'secondary');
}
// The Standard View look of the equipped weapon: { type, skin, jitte, bar, pike, staff } (frozen, one object per type and skin;
// no allocation per frame). `bar`/`pike`/`staff` are colour overrides (null: the default look). Tools have no Standard View look.
const STD_LOOKS = new Map();
export const STD_PLAIN = Object.freeze({ type: null, skin: '', jitte: false, bar: null, pike: null, staff: null });
export function stdWeaponLook(save) {
  const type = equippedType(save, 'primary'); if (!type) return STD_PLAIN;
  const skin = wornSkin(save, type), key = `${type}|${skin}`;
  let look = STD_LOOKS.get(key);
  if (!look) { const std = cosmetic(skin)?.std || null; look = Object.freeze({ type, skin, jitte: std?.jitte === true, bar: std?.bar || null, pike: std?.pike || null, staff: std?.staff || null }); STD_LOOKS.set(key, look); }
  return look;
}

// ---------------------------------------------------------------- the caches
const ORDINARY = /^dungeon:.*:g\d+:(-?\d+):(-?\d+):[^:]+$/; // torn-pages.ts: an ordinary crossing's id, with its section
const raritiesInUse = () => COSMETIC_RARITY_ORDER.filter((r) => COSMETICS.some((s) => s.rarity === r));
const roll = (seed, key) => (hashSeed(`${seed}:${WARDROBE_CACHE.key}:${key}`) % 100000) / 100000;
// The rarity of the cache in this ordinary crossing, or null. Pure: the seed and the crossing's id.
export function cacheInCrossing(seed, dungeonId) {
  const m = ORDINARY.exec(String(dungeonId || '')); if (!m) return null;
  const depth = Math.abs(Number(m[1])) + Math.abs(Number(m[2])), B = WARDROBE_CACHE.readingBands, band = depth > B.far ? 3 : depth > B.middle ? 2 : depth > B.campaign ? 1 : 0;
  for (const r of raritiesInUse()) { const D = COSMETIC_RARITY[r].dungeon; if (depth >= D.minDepth && roll(seed, `${r}:${dungeonId}`) < D.chance + D.deepBonus * band) return r; }
  return null;
}
// The rarity of the cache in an open-world section seen for the first time, or null. Pure.
export function cacheInSection(seed, rx, ry) {
  const depth = Math.abs(Number(rx) || 0) + Math.abs(Number(ry) || 0);
  for (const r of raritiesInUse()) { const W = COSMETIC_RARITY[r].world; if (depth >= W.minDepth && roll(seed, `${r}:world:${rx},${ry}`) < W.chance) return r; }
  return null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea/;
function openSpot(map, seed, site) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 24, entry = map.entry || { x: 4, y: 5 }, taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  const open = map.tiles.filter((t) => t && !t.blocked && !t.environment && !t.structure && !t.chasm && t.x > 1 && t.y > 1 && t.x < w - 2 && Math.hypot(t.x - entry.x, t.y - entry.y) >= WARDROBE_CACHE.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind)));
  return open.length ? open[hashSeed(`${seed}:${WARDROBE_CACHE.key}-at:${site}`) % open.length] : null;
}
const cacheObject = (site, rarity, x, y) => ({ id: `wardrobe-cache:${site}`, kind: 'wardrobeCache', site, rarity, name: WARDROBE_CACHE.name, x, y, state: 'closed', actions: ['open'] });
function trimRecords(c) {
  const keys = Object.keys(c.caches); if (keys.length <= WARDROBE_CACHE.recordsMax) return;
  for (const k of keys.filter((q) => c.caches[q].state === 'opened').slice(0, keys.length - WARDROBE_CACHE.recordsMax)) delete c.caches[k];
}
// A dungeon's cache (game.ts loadArea, after generation, beside the Torn Pages): laid on open floor away from the entry while it
// waits; nothing once opened. Returns the object or null.
export function addCrossingCache(map, save, dungeonId) {
  if (!map?.tiles?.length || map.multiLevel || map.arena || map.underwater || map.objects?.some((o) => o.kind === 'wardrobeCache')) return null;
  const rarity = cacheInCrossing(save?.seed, dungeonId); if (!rarity) return null;
  const site = String(dungeonId), r = save?.wayfarer?.cosmetics?.caches?.[site]; if (r?.state === 'opened') return null;
  const at = openSpot(map, save.seed, site); if (!at) return null;
  const o = cacheObject(site, rarity, at.x, at.y); (map.objects ||= []).push(o); return o;
}
// An open-world section's cache (game.ts loadArea, beside the Watcher). `firstSeen`: no atlas record of this section before this
// load. A section seen for the first time may be given one, recorded in the save; one recorded before is laid while it waits.
export function addSectionCache(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length || map.settlement || map.objects?.some((o) => o.kind === 'wardrobeCache')) return null;
  const site = `world:${rx},${ry}`;
  let r = save?.wayfarer?.cosmetics?.caches?.[site];
  if (!r) {
    if (!firstSeen) return null;
    const rarity = cacheInSection(save.seed, rx, ry); if (!rarity) return null;
    const at = openSpot(map, save.seed, site); if (!at) return null;
    const c = record(save); r = c.caches[site] = { state: 'waiting', rarity, x: at.x, y: at.y }; trimRecords(c);
  }
  if (r.state !== 'waiting' || !Number.isFinite(r.x)) return null;
  const o = cacheObject(site, COSMETIC_RARITY[r.rarity] ? r.rarity : 'rare', r.x, r.y); (map.objects ||= []).push(o); return o;
}
// The skin a cache at `site` opens to: one of its rarity not owned yet (any rarity when that pool is spent), chosen by the seed
// and the site, in table order. Null when every skin is owned. Pure.
export function cacheSkin(save, site, rarity = 'rare') {
  const unowned = (r) => COSMETICS.filter((s) => (!r || s.rarity === r) && !ownsSkin(save, s.id));
  const pool = unowned(rarity).length ? unowned(rarity) : unowned(null);
  return pool.length ? pool[hashSeed(`${save?.seed}:${WARDROBE_CACHE.key}-skin:${site}`) % pool.length] : null;
}
// Opening one. Returns { ok, first, skin?, found, total, message }.
export function openWardrobeCache(save, o) {
  if (o?.kind !== 'wardrobeCache' || typeof o.site !== 'string') return { ok: false, message: 'Nothing here to open.' };
  const c = record(save), prior = c.caches[o.site];
  Object.assign(o, { state: 'opened', actions: [], name: WARDROBE_CACHE.opened });
  if (prior?.state === 'opened') return { ok: true, first: false, ...cosmeticsFound(save), message: 'The cache is empty now.' };
  const skin = cacheSkin(save, o.site, o.rarity);
  c.caches[o.site] = { ...(prior || {}), state: 'opened', rarity: o.rarity, ...(skin ? { gave: skin.id } : {}) }; trimRecords(c);
  if (!skin) return { ok: true, first: true, ...cosmeticsFound(save), message: 'A Wardrobe cache. It is empty: you have found every skin it could hold.' };
  grantSkin(save, skin.id);
  const n = cosmeticsFound(save), type = cosmeticType(skin.type);
  return { ok: true, first: true, skin, ...n, message: `A Wardrobe cache: ${skin.name.startsWith('the ') ? skin.name : `the ${skin.name}`}, a look for the ${type.slot === 'body' ? 'Wayfarer' : type.name}. Wear it from Pack → Wardrobe. (${n.found} of ${n.total} found.)` };
}
