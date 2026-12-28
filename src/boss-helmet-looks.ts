// The boss helmets (Tim, 2026-12-27: "We can add all the cosmetics that you mentioned... six visual passes on all of them"): six head
// pieces for the Wardrobe's Head row, each made from a beast's material, as the boss armour skins are (boss-skins.ts). Data only, no
// imports, so cosmetics.ts, the rules (boss-helmets.ts), the Close View kits (boss-helmet-kits.ts) and the Standard View
// (boss-helmet-view.ts) can all read it without a cycle. Presentation only: no stat, rule or generator reads a helmet, except the
// Spinner's Lantern's light and reveal (HELMET_SIGHT, below).
//
// Each helmet reshapes the head rather than standing on it (Tim's taste, from the Ascetic's Headdress, the crystal mask and the
// Skull Clamp): it is worn in the crystal mask's place (suit-looks.ts frameHeadLook), over any armour skin or the Headdress's body.
//   Void Mask      (the Void Walker)     a smooth, featureless, long alien head, a faint starfield drifting across it
//   Hoop Halo      (the Hoopwarden)      a close bronze band round the brow, three small ringed eyes turning slowly round the head
//   Belfry Cowl    (the Wandering Belfry) a hood of dressed stone, a pointed arch framing the face, candlelight inside
//   Crown of Ribbons (the Hitchcrown)    a circlet of bone tines, wet red ribbons hanging and swaying from the back
//   Facet Helm     (the Unfolder)        a helm of cube faces with gold in the seams; the faces part a little in a dodge
//   Mothwing Veil  (the Ashen Moth)      an ash-grey cap, wing-shaped cheek plates with ember eyespots, ash drifting off behind
//   Spinner's Lantern (the Kitefather)   (2026-12-28) a little lighthouse lantern over the crown, its lamp lit and breathing; eight thin
//                                        jointed legs curl down round the head from its gallery like a cage, a pair of red eyes on the brow
//
// THE GATE (Tim, 2026-12-27): cosmetics of the NEW bosses (the Unfolder, the Belfry, the Hoopwarden, the Hitchcrown) can be made
// whenever; NEW cosmetics of OLDER monsters (the Void Walker, the Ashen Moth) only once a town past section 1000 is reached
// (cosmetic-gate.ts `far1000`).
const f = Object.freeze;
export const BOSS_HELMET_IDS = f(['voidMask', 'hoopHalo', 'belfryCowl', 'ribbonCrown', 'facetHelm', 'mothVeil', 'spinnerLantern']);
// `skin` the cosmetic's id (type 'head'); `kit` the head kit both views know; `from` the beast whose material makes it; `gate`
// cosmetic-gate.ts (absent: open); `std` the Standard View colours (boss-helmet-view.ts).
export const BOSS_HELMETS = f({
  voidMask: f({ skin: 'void-mask:head', name: 'Void Mask', kit: 'helm:voidMask', from: 'voidWalker', gate: 'far1000',
    blurb: 'A smooth, long head with no face at all; far stars drift slowly across its dark.',
    std: f({ shell: '#16142c', shellLit: '#2b2652', rim: '#4d3f86', edge: '#05040c', star: '#efe4ff', starDim: '#a988ff' }) }),
  hoopHalo: f({ skin: 'hoop-halo:head', name: 'Hoop Halo', kit: 'helm:hoopHalo', from: 'hoopwarden',
    blurb: 'A close bronze band round the brow; three small ringed eyes turn slowly round it.',
    std: f({ band: '#c08e44', bandLit: '#e2b464', bandDark: '#7e5728', rim: '#5f9a7c', eye: '#ff8a1c', eyeCore: '#ffe0a0', edge: '#2a1a0a' }) }),
  belfryCowl: f({ skin: 'belfry-cowl:head', name: 'Belfry Cowl', kit: 'helm:belfryCowl', from: 'belfry',
    blurb: 'A hood of dressed stone, its pointed arch framing the face, a candle burning low inside.',
    std: f({ stone: '#bfb196', stoneDark: '#8d7f69', rim: '#ddd2bb', slate: '#56606c', face: '#2a2230', candle: '#ffd47a', candleHot: '#fff3c4', edge: '#3a3026' }) }),
  ribbonCrown: f({ skin: 'ribbon-crown:head', name: 'Crown of Ribbons', kit: 'helm:ribbonCrown', from: 'hitchcrown',
    blurb: 'A circlet of bone tines; wet red ribbons hang from it and stir as you move.',
    std: f({ bone: '#efe4c8', boneDark: '#a8946a', ribbon: '#9a1622', ribbonDark: '#5a0a12', sheen: '#e0505a', eye: '#ff3b2e', edge: '#2a160c' }) }),
  facetHelm: f({ skin: 'facet-helm:head', name: 'Facet Helm', kit: 'helm:facetHelm', from: 'unfolder',
    blurb: 'A helm of pale hinged faces, gold light in its seams; the faces part a little when you dodge.',
    std: f({ face: '#ddd6c6', side: '#b3ab9a', top: '#ece6d8', seam: '#ffcf6a', slit: '#fff0c0', edge: '#3a3226' }) }),
  mothVeil: f({ skin: 'moth-veil:head', name: 'Mothwing Veil', kit: 'helm:mothVeil', from: 'ashenMoth', gate: 'far1000',
    blurb: 'An ash-grey cap and wing-shaped cheek plates with ember eyespots; ash drifts off behind you.',
    std: f({ cap: '#6a625a', capDark: '#3a3430', wing: '#8a847c', wingDark: '#55504a', vein: '#ff8a2a', eye: '#ff6a1a', ash: '#b8b0a4', edge: '#14110e' }) }),
  spinnerLantern: f({ skin: 'spinner-lantern:head', name: "Spinner's Lantern", kit: 'helm:spinnerLantern', from: 'kitefather',
    blurb: 'A little lighthouse lantern over your crown, its lamp breathing; eight thin jointed legs curl down round your head from its gallery.',
    effect: "Its one effect beyond looks: its lamp lights your way in the dark as the Lantern does, and shows foes hidden near you (behind walls, in the dark) as silhouettes.",
    std: f({ glass: '#ffe7a0', glassHot: '#fffbe8', iron: '#26282c', cap: '#a8382e', capLit: '#d0564a', band: '#e8dec6', leg: '#3a3532', knee: '#9a8e82', eye: '#ff3a2a', edge: '#141416', glow: '#fff2c0' }) }),
});
// The materials these helmets add (save.materials, the crafting store; additive at schema 14: types.ts keeps any count there): each
// beast below leaves `every` on each kill (boss-helmets.ts helmetMaterialDrop, one line in game.ts defeatEnemy, beside boss-skins.ts
// bossMaterialDrop). The Unfolder, the Belfry and the Hoopwarden already leave theirs (boss-skins.ts BOSS_MATERIALS).
export const HELMET_MATERIALS = f({
  crownRibbon: f({ beast: 'hitchcrown', name: 'Crown Ribbon', word: 'crown ribbon', every: 1, title: 'THE HITCHCROWN FALLS',
    text: 'A Crown Ribbon: a length of its red ribbon, still wet, still faintly stirring.' }),
  voidGlass: f({ beast: 'voidWalker', name: 'Void Glass', word: 'void glass', every: 1, title: 'THE VOID WALKER IS STILLED',
    text: 'Void Glass: a dark sliver of where it walked, a few far stars caught inside.' }),
  ashScale: f({ beast: 'ashenMoth', name: 'Ash Scale', word: 'ash scale', every: 1, title: 'THE ASHEN MOTH FALLS',
    text: 'An Ash Scale: a wing scale the size of a palm, grey, an ember still in its vein.' }),
});
// The recipes, by save.materials key: the beast's own material and the common ones beside it (a little less than an armour skin's).
export const BOSS_HELMET_RECIPES = f({
  'void-mask:head': f({ voidGlass: 4, lumenDust: 8, cinderIron: 4 }),
  'hoop-halo:head': f({ hoopShard: 4, cinderIron: 8, lumenDust: 2 }),
  'belfry-cowl:head': f({ belfryStone: 4, cinderIron: 6, lumenDust: 4 }),
  'ribbon-crown:head': f({ crownRibbon: 4, cinderIron: 4, lumenDust: 6 }),
  'facet-helm:head': f({ netFragment: 4, cinderIron: 6, lumenDust: 4 }),
  'moth-veil:head': f({ ashScale: 4, lumenDust: 8, cinderIron: 2 }),
  'spinner-lantern:head': f({ kiteSilk: 4, cinderIron: 6, lumenDust: 4 }), // the Kitefather's Kite Silk (boss-skins.ts BOSS_MATERIALS)
});
export const HELMET_MATERIAL_WORDS = f({ cinderIron: 'cinder iron', lumenDust: 'lumen dust', netFragment: 'net fragment', belfryStone: 'belfry stone', hoopShard: 'hoop shard', kiteSilk: 'kite silk',
  ...Object.fromEntries(Object.entries(HELMET_MATERIALS).map(([k, m]) => [k, m.word])) });
// The motion (both views): `period` ms of one loop and `frames` Close View frames in it (each frame a kit of its own: the kits hold
// still between them, so a frame costs nothing to choose); `run`: a second set of frames for the trail while she moves. Reduced
// Motion holds frame 0. The Facet Helm has no loop, only its parted frame while she dodges.
export const BOSS_HELMET_MOTION = f({
  voidMask: f({ period: 24000, frames: 48 }),
  hoopHalo: f({ period: 10000, frames: 40 }), // a third of a turn: the three eyes come round to where the next one was
  belfryCowl: f({ period: 1600, frames: 8 }), // the candle's flicker
  ribbonCrown: f({ period: 2400, frames: 24, run: true }),
  facetHelm: f({ period: 0, frames: 1, dodge: true }),
  mothVeil: f({ period: 1800, frames: 18, run: true }),
  spinnerLantern: f({ period: 2400, frames: 16 }), // the lamp breathing, the legs flexing a little in turn
  moving: .35, // tiles a second: faster than this, the trail frames
});
// The one helmet with an effect beyond looks (Tim, 2026-12-28: "the spider lantern helmet should be pretty bright... so that the enemies
// that are generally occluded, they will be visible"): worn, the Spinner's Lantern lights her way as the lit Lantern does (spell-slots.ts
// LANTERN: dungeons, and outdoors at night), lengthens a labyrinth's light by `fog` tiles (lore.ts lightRadius), and a creature out of
// her sight within `reveal` tiles (its light reaches `light` times as far as the Lantern's, in dungeons and at night), which would be hidden (labyrinths.ts creatureSightLevel's ambush rule, close-view.ts
// closeViewCreatureSight), is drawn as the out-of-sight silhouette instead. Read with one property lookup; nothing allocated.
export const HELMET_SIGHT = f({ spinnerLantern: f({ skin: 'spinner-lantern:head', fog: 2, reveal: 8, light: 1.5 }) }); // `light`: its reach x the Lantern's (brighter than the Lantern, Tim 2026-12-28)
export const spinnerLanternWorn = (save) => save?.wayfarer?.cosmetics?.worn?.head === HELMET_SIGHT.spinnerLantern.skin;
export const bossHelmetBySkin = (skin) => BOSS_HELMET_IDS.find((id) => BOSS_HELMETS[id].skin === skin) || '';
export const bossHelmetByKit = (kit) => BOSS_HELMET_IDS.find((id) => BOSS_HELMETS[id].kit === kit) || '';
