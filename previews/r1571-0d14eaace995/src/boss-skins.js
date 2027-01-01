// Boss materials and the armour skins they craft (Tim, 2026-12-27: "I don't know what these fragments should craft. Trophies suck...
// give you things you can craft cosmetics from... armour skins... Defeat one maybe 5 times and you have enough to craft the armour, or
// the armour skin for your robot or power suit. They're mostly looks; they don't really do anything for you.")
//
// THE MATERIALS (save.materials, the crafting store; additive at schema 14: types.ts keeps any count there): each boss below now
// leaves its material on every kill, not only its first. The first kill's own reward is unchanged and stays its hook's (the
// Unfolder's one Net Fragment, unfolder-hooks.ts; the Belfry's Stone a broken leg, belfry-hooks.ts); `every` is what each later
// kill leaves (bossMaterialDrop, one line in game.ts defeatEnemy). The Hoopwarden had no material: its Hoop Shard is given on every
// kill (`first` on the first too), and only by the half that falls last (the half that falls first pays nothing, hoopwarden.ts).
// THE SKINS (cosmetics.ts COSMETIC_CRAFTED; their looks boss-skin-looks.ts): made at the Wardrobe (Pack -> Wardrobe, the Armour row)
// from BOSS_SKIN_RECIPES, once each; made, a skin is owned and worn at once, and worn or taken off like any armour skin. Presentation
// only: no stat, rule or generator reads them.
// Pure rules over the save (and the creature's own flags): no DOM, no GL, no randomness.
import { isUnfolder } from './unfolder.js?v=r1571-0d14eaace995';
import { isBelfry } from './belfry.js?v=r1571-0d14eaace995';
import { isHoop } from './hoopwarden.js?v=r1571-0d14eaace995';
import { isWall } from './wallwright.js?v=r1571-0d14eaace995';
import { isKite } from './kitefather.js?v=r1571-0d14eaace995';
import { isGnomon } from './gnomon.js?v=r1571-0d14eaace995';
import { isKeel, KEEL_MATERIAL } from './lodestar-keel.js?v=r1571-0d14eaace995';
import { isErrata, ERRATA_MATERIAL } from './errata.js?v=r1571-0d14eaace995';
import { isStormwheel } from './stormwheel.js?v=r1571-0d14eaace995';
import { isSidelong } from './sidelong.js?v=r1571-0d14eaace995';
import { cosmetic, ownsSkin, grantSkin, wearSkin, COSMETIC_GLASS, cosmeticType } from './cosmetics.js?v=r1571-0d14eaace995';
import { cosmeticGateOpen, cosmeticGateLabel } from './cosmetic-gate.js?v=r1571-0d14eaace995';
import { BOSS_HELMET_RECIPES } from './boss-helmet-looks.js?v=r1571-0d14eaace995'; // (data only) a material that makes a helmet names it in its notice

// per material: the boss, its words, what a later kill leaves (`every`), what the first kill leaves on top of its own hook's (`first`)
export const BOSS_MATERIALS = Object.freeze({
  netFragment: Object.freeze({ boss: 'unfolder', name: 'Net Fragment', word: 'net fragment', every: 1, first: 0,
    text: 'A Net Fragment: a hinged square of pale stone, gold still in its seam.' }),
  belfryStone: Object.freeze({ boss: 'belfry', name: 'Belfry Stone', word: 'belfry stone', every: 1, first: 0,
    text: 'A Belfry Stone: dressed stone from its broken frame, still ringing faintly when struck.' }),
  hoopShard: Object.freeze({ boss: 'hoopwarden', name: 'Hoop Shard', word: 'hoop shard', every: 1, first: 1,
    text: 'A Hoop Shard: a curved length of the wheel\'s bronze rim, an eye-socket in it still warm.' }),
  // the Wallwright (2026-12-28): every kill, the first too, as the Hoop Shard. `awaits`: no skin or helmet makes use of it yet (Tim: design
  // the boss cosmetics separately); it waits in the Pack, and a recipe naming `mortarKeystone` is all a future cosmetic needs.
  mortarKeystone: Object.freeze({ boss: 'wallwright', name: 'Mortar Keystone', word: 'mortar keystone', every: 1, first: 1, awaits: 'recipe',
    text: 'A Mortar Keystone: the wedge from the Wallwright\'s last arch, its mortar still wet in the joints.' }),
  // the Kitefather (2026-12-28): its Kite Silk on every kill, the first too; it makes the Spinner's Lantern helmet (boss-helmet-looks.ts
  // BOSS_HELMET_RECIPES, the rework of 2026-12-28)
  kiteSilk: Object.freeze({ boss: 'kitefather', name: 'Kite Silk', word: 'kite silk', every: 1, first: 1,
    text: 'Kite Silk: a strip of a cut kite, edged like a razor, a thread of its tether\'s glow still in it.' }),
  // the Gnomon (2026-12-28; the catalogue's W7: "a Gnomon Glass drop on the first kill"): one on the first kill and one on every kill after
  // It makes the Gnomon Glass weapon skins (2026-12-28: cosmetics.ts COSMETIC_GLASS, BOSS_SKIN_RECIPES below)
  gnomonGlass: Object.freeze({ boss: 'gnomon', name: 'Gnomon Glass', word: 'gnomon glass', every: 1, first: 1,
    text: 'A Gnomon Glass: a lens of fused sand from under its sun, still warm, a sliver of shadow caught inside that turns when you turn it.' }),
  // the Lodestar Keel (2026-12-28; the catalogue's W6): one on the first kill and one on every kill after (lodestar-keel.ts KEEL_MATERIAL)
  // `pending`: no skin is made from it yet (a later cosmetics pass adds its recipe to BOSS_SKIN_RECIPES); it waits in the Pack until then
  lodeIron: Object.freeze({ boss: 'lodestarKeel', name: KEEL_MATERIAL.name, word: KEEL_MATERIAL.word, every: KEEL_MATERIAL.every, first: KEEL_MATERIAL.first, pending: KEEL_MATERIAL.pending, text: KEEL_MATERIAL.text }),
  // the Errata (2026-12-28; the catalogue's W3): one on the first kill and one on every kill after (errata.ts ERRATA_MATERIAL); `pending`: no skin yet
  giltLeaf: Object.freeze({ boss: 'errata', name: ERRATA_MATERIAL.name, word: ERRATA_MATERIAL.word, every: ERRATA_MATERIAL.every, first: ERRATA_MATERIAL.first, pending: ERRATA_MATERIAL.pending, text: ERRATA_MATERIAL.text }),
  // the Stormwheel (2026-12-28; the catalogue's W2: "a Hailheart Shard relic drop on the first kill"): one on the first kill and one on
  // every kill after; `pending`: no skin is made from it yet (a later cosmetics pass adds its recipe); it waits in the Pack until then
  hailheartShard: Object.freeze({ boss: 'stormwheel', name: 'Hailheart Shard', word: 'hailheart shard', every: 1, first: 1, pending: true,
    text: 'A Hailheart Shard: a facet of blue ice from the storm\'s heart. It never melts, and it is always wet to the touch.' }),
  // the Sidelong (2026-12-28; the catalogue's W5): its Sidelong Sinew on every kill, the first too. No cosmetic uses it yet (`pending`:
  // a later cosmetics pass adds its recipe to BOSS_SKIN_RECIPES); it waits in save.materials for one
  sidelongSinew: Object.freeze({ boss: 'sidelong', name: 'Sidelong Sinew', word: 'sidelong sinew', every: 1, first: 1, pending: true,
    text: 'A Sidelong Sinew: a long grey cord from one of its arms, still drawing tight when you are not looking at it.' }),
  // The three new world beasts (Tim, 2026-12-29: "all these bosses get cosmetic rewards... at the boss forge"): each leaves its material on
  // every kill, the first too, and so does one she fells when it came into another fight (`joiner`, game.ts kinJoinerReward). The Boss
  // Forge works them (boss-forge.ts FORGE_RECIPES: each beast's armour, trophy and round or coating; the Lynx Engine from all four cats').
  gnashQuill: Object.freeze({ boss: 'gnashmane', name: 'Gnash Quill', forge: true, word: 'gnash quill', every: 1, first: 1, awaits: 'recipe' /* its uses are Boss Forge recipes (FORGE_RECIPES), not a skin or helmet */,
    text: 'A Gnash Quill: a bone-white spine from its red mane, barbed at the tip and still faintly sour with rot.' }),
  jokaIron: Object.freeze({ boss: 'kaiju', name: 'Joka Forge-Iron', forge: true, word: 'joka forge-iron', every: 1, first: 1, awaits: 'recipe' /* its uses are Boss Forge recipes (FORGE_RECIPES), not a skin or helmet */,
    text: 'Joka Forge-Iron: a hammered splinter from one of its shoulder spears, still warm at the root where it met the hide.' }),
  lumenFur: Object.freeze({ boss: 'lumenLynx', name: 'Lumen Fur', forge: true, word: 'lumen fur', every: 1, first: 1, awaits: 'recipe' /* its uses are Boss Forge recipes (FORGE_RECIPES), not a skin or helmet */,
    text: 'Lumen Fur: a tuft of violet fur that glows faintly in your hand, and brighter when you move.' }),
  // The Stalker and the Questing Beast (2026-12-29, for the Lynx Engine): theirs on every kill as well (each had none in the forge's list).
  stalkerSilver: Object.freeze({ boss: 'stalker', name: 'Stalker Silver', forge: true, word: 'stalker silver', every: 1, first: 1, awaits: 'recipe' /* its uses are Boss Forge recipes (FORGE_RECIPES), not a skin or helmet */,
    text: 'Stalker Silver: a curl of its silver pelt, cold as a coin, that will not keep one shape in your hand.' }),
  questingHorn: Object.freeze({ boss: 'questingBeast', name: 'Questing Horn', forge: true, word: 'questing horn', every: 1, first: 1, awaits: 'recipe' /* its uses are Boss Forge recipes (FORGE_RECIPES), not a skin or helmet */,
    text: 'A Questing Horn: a chip of its horn, ringed like a tree, humming when you face the way it ran.' }),
});
const BOSS_OF = Object.freeze([['unfolder', isUnfolder], ['belfry', isBelfry], ['hoopwarden', (e) => !!e?.hoopwarden || isHoop(e)], ['wallwright', (e) => !!e?.wallwright || isWall(e)], ['kitefather', (e) => !!e?.kitefather || isKite(e)], ['gnomon', isGnomon], ['lodestarKeel', isKeel], ['errata', isErrata], ['stormwheel', isStormwheel], ['sidelong', isSidelong],
  ['gnashmane', (e) => e?.kind === 'gnashmane'], ['kaiju', (e) => e?.kind === 'kaiju'], ['lumenLynx', (e) => e?.kind === 'lumenLynx'], ['stalker', (e) => !!e?.stalker && !e.stalkerOf], ['questingBeast', (e) => !!e?.questingBeast]]); // the new beasts by kind (a joiner too), the Stalker and the Questing Beast by their own marks
const MATERIAL_OF = Object.freeze(Object.fromEntries(Object.entries(BOSS_MATERIALS).map(([k, m]) => [m.boss, k])));
const TITLES = Object.freeze({ unfolder: 'THE UNFOLDER LIES OPEN', belfry: 'THE BELFRY FALLS SILENT', hoopwarden: 'THE HOOPWARDEN IS BROKEN', wallwright: 'THE WALLWRIGHT IS LEVELLED', kitefather: 'THE KITEFATHER IS GROUNDED', gnomon: 'THE GNOMON\'S SUN GOES OUT', lodestarKeel: 'THE LODESTAR KEEL COMES TO REST', errata: 'THE ERRATA IS STRUCK OUT', stormwheel: 'THE HAILHEART SHATTERS', sidelong: 'THE SIDELONG IS CAUGHT AT LAST', gnashmane: 'GNASHMANE FALLS', kaiju: 'THE JOKA FALLS', lumenLynx: 'LUMENLYNX GOES DARK', stalker: 'THE STALKER LEAVES ITS SILVER', questingBeast: 'THE QUESTING BEAST\'S HORN' });

// The recipes: the boss's own material (`boss`) and the common ones beside it, by save.materials key.
export const GLASS_RECIPE = Object.freeze({ gnomonGlass: 5, lumenDust: 4 }); // five kills a skin, as the armour skins
export const BOSS_SKIN_RECIPES = Object.freeze({
  'foldknight:armour': Object.freeze({ netFragment: 5, cinderIron: 12, lumenDust: 6 }),
  'seraph:armour': Object.freeze({ belfryStone: 5, cinderIron: 8, lumenDust: 10 }),
  'hoopward:armour': Object.freeze({ hoopShard: 5, cinderIron: 14, lumenDust: 4 }),
  // the head pieces (head-pieces.ts): the Briar Stag leaves no material, so the Antler Crest is wood, stone and dust (and gated,
  // cosmetics.ts `gate`); there is no Lumen Wilds material either, so the Bloomhead is the Unfolder's Net Fragments and lumen dust
  'antler-crest:head': Object.freeze({ wood: 24, stone: 8, lumenDust: 6 }),
  'bloomhead:head': Object.freeze({ netFragment: 3, lumenDust: 12 }),
  // the Gnomon Glass weapon skins (2026-12-28; cosmetics.ts COSMETIC_GLASS): one for each weapon, five Gnomon Glass and some lumen dust each
  ...Object.fromEntries(COSMETIC_GLASS.map((c) => [c.id, GLASS_RECIPE])),
});
const COMMON_WORDS = Object.freeze({ cinderIron: 'cinder iron', lumenDust: 'lumen dust', wood: 'wood', stone: 'stone' });
const wordOf = (k) => BOSS_MATERIALS[k]?.word || COMMON_WORDS[k] || k;
const have = (save, k) => Math.max(0, Math.floor(Number(save?.materials?.[k]) || 0));

// The boss a creature is ('unfolder' | 'belfry' | 'hoopwarden' | 'wallwright' | 'kitefather'), or ''.
export function bossOf(e) { for (const [id, is] of BOSS_OF) if (is(e)) return id; return ''; }
// A boss felled (game.ts defeatEnemy, after its own hook; `first`: the world beast pool's first spoils, game.ts takeFirstSpoils).
// Adds its material to save.materials and returns { material, count, title, detail } for the notice, or null (not one of these
// bosses, no rewards, a summon, already paid, or nothing to leave). `joiner`: a kin joiner she felled (game.ts kinJoinerReward), which
// pays as its own hunt's fall would though it carries `noRewards` (its marker for every other reward); only one of the kin.
export function bossMaterialDrop(save, e, first = false, joiner = false) {
  const boss = bossOf(e); if (!boss || !save || (e.noRewards && !(joiner && e.kinJoinOf)) || e.summonedBy || e.bossMatPaid) return null;
  const k = MATERIAL_OF[boss], M = BOSS_MATERIALS[k], n = first ? M.first : M.every; if (!(n > 0)) return null;
  e.bossMatPaid = true; const m = (save.materials ||= {}); m[k] = have(save, k) + n;
  return { material: k, count: n, title: TITLES[boss], detail: `${n === 1 ? M.text : `${n} ${M.word}s.`} You have ${m[k]} (${craftHint(k)})` };
}
const craftHint = (k) => { const id = Object.keys(BOSS_SKIN_RECIPES).find((r) => BOSS_SKIN_RECIPES[r][k]); const s = id ? cosmetic(id) : null; if (s) return `${BOSS_SKIN_RECIPES[id][k]} make the ${s.name}: Pack → Wardrobe, ${cosmeticType(s.type)?.slot === 'primary' ? 'Weapons' : 'Armour'}`;
  const hid = Object.keys(BOSS_HELMET_RECIPES).find((r) => BOSS_HELMET_RECIPES[r][k]), h = hid ? cosmetic(hid) : null; return h ? `${BOSS_HELMET_RECIPES[hid][k]} make the ${h.name}: Pack → Wardrobe, Head` : BOSS_MATERIALS[k]?.forge ? 'Sela works it at the Boss Forge' : 'a crafting material'; };

// What a recipe needs, as words ("5 net fragment, 12 cinder iron, 6 lumen dust"), and what is still missing.
export const recipeText = (id) => Object.entries(BOSS_SKIN_RECIPES[id] || {}).map(([k, n]) => `${n} ${wordOf(k)}`).join(', ');
export function recipeMissing(save, id) { const R = BOSS_SKIN_RECIPES[id]; if (!R) return []; return Object.entries(R).filter(([k, n]) => have(save, k) < n).map(([k, n]) => `${n - have(save, k)} more ${wordOf(k)}`); }
// Whether its gate is open (cosmetic-gate.ts; no gate: open), and the words for a shut one.
export const skinGateOpen = (save, id) => cosmeticGateOpen(save, cosmetic(id)?.gate);
export const skinGateLabel = (id) => cosmeticGateLabel(cosmetic(id)?.gate);
export const canCraftSkin = (save, id) => !!BOSS_SKIN_RECIPES[id] && !ownsSkin(save, id) && skinGateOpen(save, id) && recipeMissing(save, id).length === 0;
// Makes the skin: the materials spent, the skin owned and worn. Returns { ok, message }.
export function craftBossSkin(save, id) {
  const R = BOSS_SKIN_RECIPES[id], s = cosmetic(id); if (!R || !s) return { ok: false, message: 'That cannot be made.' };
  if (ownsSkin(save, id)) return { ok: false, message: `The ${s.name} is already yours.` };
  if (!skinGateOpen(save, id)) return { ok: false, message: `The ${s.name} cannot be made yet: ${skinGateLabel(id)}` };
  const missing = recipeMissing(save, id); if (missing.length) return { ok: false, message: `The ${s.name} needs ${missing.join(', ')}.` };
  const m = (save.materials ||= {}); for (const [k, n] of Object.entries(R)) m[k] = have(save, k) - n;
  grantSkin(save, id); wearSkin(save, s.type, id);
  return { ok: true, message: `The ${s.name} is made and worn. Wear or change it from Pack → Wardrobe.` };
}
