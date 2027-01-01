// The Boss Forge (phase 1; design 2026-12-28; Tim, 2026-12-28: "the boss forge... only becomes available after... more than 500 squares
// out from the Ember Refuge... that's really the true start of high rank... you start trying to fine tune your build"). Sela works
// boss materials into trophies, special rounds and the existing boss cosmetics, at a Pack tab of its own (menu-boss-forge.ts) and as
// her own action at the Ember Refuge.
//
// THE UNLOCK, in two tiers (Tim, 2026-12-29: "high rank really starts at 250, 500 is a level up"; BOSS_FORGE.tiers): the first
// time the Wayfarer stands more than a tier's `ring` sections (rings) out from the Ember Refuge: her farthest reach, the
// straight-line distance of the farthest section in save.explored (quests.ts farthest, the record the far quests, the Paths and the
// Divine Viscera hint read). Never on holding a material. Ring 250 opens the table (save.bossForge.unlocked): every cosmetic, every
// trophy, the first rounds and coatings. Ring 500 opens the build-changers (save.bossForge.deep): the Hod Mortar and its shells, the
// forged mounts, the heavier rounds and coatings. Each recipe names its tier (FORGE_RECIPES `tier`; the existing boss skins and
// helmets are tier 1); before her tier reaches it a recipe shows greyed out, "Opens past ring 500". The boss-kill gates stay on top.
// A journey already past a ring opens it on load (ensureBossForge from freshSave / migrateSave), with its Journal line; in play
// bossForgeReached (game.ts, where a section is first explored) opens it with a notice and the Journal line, once each. A journey
// the old rule (one gate at ring 500) had already unlocked keeps every recipe: its `deep` is derived from the old flag.
//
// THE CARDS: one a boss material she has held or whose boss she has felled. Each shows her count, her kills of that boss (codex.kills)
// and its recipes, grouped Cosmetic / Rounds / Trophy. The cosmetics are the existing boss skins and helmets (boss-skins.ts
// BOSS_SKIN_RECIPES, boss-helmet-looks.ts BOSS_HELMET_RECIPES) and are made by their own crafters (craftBossSkin, craftHelmet), so the
// Wardrobe and the Forge make the same thing the same way. Recipes of materials not in the game yet (`later`) are listed here and
// never shown.
//
// TROPHIES: +`add` to one attribute while worn; one worn at a time (save.bossForge.worn). characterStats and statRank (game.ts) read
// the attributes through trophyStats, one reused object: save.stats is never written, so retraining, the respec and every stat
// point stay exactly as they were.
//
// ROUNDS: a recipe makes `makes` special rounds of a ROUND_KINDS kind (tool-forms.ts) into save.rounds.special; the kind loaded
// (save.rounds.load) is spent first. applyRoundStatus (game.ts landHit, a shot tagged `round`) lays its effect.
//
// PHASE 2 (2026-12-28): blade coatings (COATINGS, save.bossForge.coat), seven more round kinds (tool-forms.ts ROUND_KINDS), the Hod
// Mortar and its shells (hod-mortar.ts), the Sunglass weapon skins (cosmetics.ts COSMETIC_FORGED), six more trophies, and the forge
// table beside Sela at the Ember Refuge (layForgeTable).
//
// PHASE 3 (2026-12-29): the Hodback (Mortar Keystone, after 5 Wallwright kills) and the Little Keel (Lode Iron and Gnomon Glass,
// after 4 Keel kills), made into the stable for good (forge-mounts.ts); the art skins (palette and accent only, cosmetics.ts
// COSMETIC_FORGED_ART): a Gilt skin for each weapon and Gilt armour (Gilt Leaf), Mason's Hod armour (Mortar Keystone) and
// Lamplighter armour (Kite Silk); and the Hod Mortar's charge tiers (hod-mortar.ts).
//
// PHASE 4 (2026-12-29, the three new world beasts): their materials (Gnash Quill, Joka Forge-Iron, Lumen Fur; and Stalker Silver and
// the Questing Horn, boss-skins.ts BOSS_MATERIALS), an armour look, a trophy and a round or coating each (Quillmane, Forgeback and
// Lumenpelt armour; the Quill Clasp, the Tread Stone, the Moon Claw; the Rot Coating, the Conduit and Lightspike Rounds), and the Lynx
// Engine (forge-mounts.ts), gated on kills of all four cats (`killsBy`).
//
// SAVE (additive at schema 14): save.bossForge = { v, unlocked (tier 1), deep (tier 2), made: { recipe: n }, trophies: { id: true }, worn, coat?, mortar?,
// ...unknown } (coat { kind, hits } or null, mortar true/false: written only once used); save.consumables.hodMortar (shells).
// Pure rules over the save and the foe: no DOM, no randomness.
import { BOSS_MATERIALS, BOSS_SKIN_RECIPES, craftBossSkin, recipeMissing, skinGateOpen, skinGateLabel } from './boss-skins.js?v=r1573-f19c548ddd78';
import { BOSS_HELMET_RECIPES, HELMET_MATERIALS } from './boss-helmet-looks.js?v=r1573-f19c548ddd78';
import { craftHelmet, helmetRecipeMissing } from './boss-helmets.js?v=r1573-f19c548ddd78';
import { cosmetic, ownsSkin, grantSkin, wearSkin, equippedType, COSMETIC_FORGED, cosmeticType } from './cosmetics.js?v=r1573-f19c548ddd78';
import { ROUNDS, ROUND_KINDS, ensureRounds } from './tool-forms.js?v=r1573-f19c548ddd78';
import { farthest } from './quests.js?v=r1573-f19c548ddd78';
import { soakFoe, soaked } from './cloudfront.js?v=r1573-f19c548ddd78';
import { HOD_MORTAR, mortarShells, ensureMortarShells } from './hod-mortar.js?v=r1573-f19c548ddd78';
import { FORGE_MOUNTS, ensureForgedMounts, forgedOwned, grantForgeMount } from './forge-mounts.js?v=r1573-f19c548ddd78'; // phase 3: the Hodback and the Little Keel
import { COSMETIC_FORGED_ART, FORGE_ARMOUR_LOOKS, FORGE_ARMOUR_IDS } from './cosmetics.js?v=r1573-f19c548ddd78'; // phase 3: the art skins

const f = Object.freeze;
export const BOSS_FORGE = f({
  v: 1,
  // The tiers (Tim, 2026-12-29), in order: past `ring` sections (rings) out from the Ember Refuge, `key` (save.bossForge) is set,
  // the notice shows once and the Journal line `recordId` is written once. A recipe of tier n opens with tiers[n - 1].
  tiers: f([
    f({ ring: 250, key: 'unlocked', recordId: 'boss-forge-unlocked', journalTitle: 'The Boss Forge',
      notice: 'Past ring 250: Sela can work boss materials now. Pack → Boss Forge, or ask her at the Ember Refuge.',
      journal: 'You have gone more than 250 sections out from the Ember Refuge. Sela can work what the great beasts leave into trophies, special rounds, blade coatings and their cosmetics: Pack → Boss Forge, or her own forge at the Refuge. Her deeper recipes wait past ring 500.' }),
    f({ ring: 500, key: 'deep', recordId: 'boss-forge-deep', journalTitle: 'The Boss Forge: the deeper recipes',
      notice: 'Past ring 500: Sela\'s deeper recipes are open. The Hod Mortar, the forged mounts, and heavier rounds and coatings: Pack → Boss Forge.',
      journal: 'You have gone more than 500 sections out from the Ember Refuge. Sela will work her deeper recipes now: the Hod Mortar and its shells, the Hodback, the Little Keel and the Lynx Engine, the Ballast, Sunglass, Rime, Leafcut, Void, Lightspike and Arc Rounds, the Sinew Wrap, the Ember Coating and the Rot Coating.' }),
  ]),
  maxMade: 1e6,
  bossNames: f({ unfolder: 'Unfolder', belfry: 'Wandering Belfry', hoopwarden: 'Hoopwarden', wallwright: 'Wallwright', kitefather: 'Kitefather', hitchcrown: 'Hitchcrown', voidWalker: 'Void Walker', ashenMoth: 'Ashen Moth', gnomon: 'Gnomon', lodestarKeel: 'Lodestar Keel', errata: 'Errata', stormwheel: 'Stormwheel', sidelong: 'Sidelong', gnashmane: 'Gnashmane', kaiju: 'Joka', lumenLynx: 'Lumenlynx', stalker: 'Stalker', questingBeast: 'Questing Beast' }),
  commons: f({ cinderIron: 'cinder iron', lumenDust: 'lumen dust', wood: 'wood', stone: 'stone' }),
  // materials named by recipes before they are in the game (`later` recipes only): never shown
  laterMaterials: f({ gnomonGlass: 'gnomon glass', lodeIron: 'lode iron', sidelongSinew: 'sidelong sinew', hailheartShard: 'hailheart shard', giltLeaf: 'gilt leaf' }),
  groups: f([f(['cosmetic', 'Cosmetic']), f(['rounds', 'Rounds']), f(['coating', 'Coatings']), f(['trophy', 'Trophy']), f(['item', 'Item']), f(['mount', 'Mount'])]),
  text: f({
    tab: 'Boss Forge',
    locked: 'Sela will work these once you have gone past ring 250',
    tierLocked: (ring) => `Opens past ring ${ring}`,
    what: 'Here she will make trophies, special rounds, blade coatings, the Hod Mortar and the boss cosmetics from what the great beasts leave.',
    reach: (d) => `You have stood ${Math.floor(d).toLocaleString('en-US')} sections out.`,
    title: 'THE BOSS FORGE',
    empty: 'Nothing for Sela to work yet. Each boss leaves a material when it falls; bring her one.',
  }),
});

// TROPHIES: by id. `material` the boss material, `cost` by save.materials key, `kills` the least kills of its boss, `adds` the
// attributes it raises while worn ({ stat: n }, at most TROPHY_MAX_ADD in all); `stat` and `add` its first attribute and the total.
const T1 = (stat, n = 2) => ({ stat, add: n, adds: f({ [stat]: n }) });
export const BOSS_TROPHIES = f({
  foldSeal: f({ ...T1('Focus'), name: 'Fold Seal', material: 'netFragment', kills: 3, cost: f({ netFragment: 4, lumenDust: 6 }),
    text: 'A square of the Unfolder\'s stone folded shut on itself, gold sealing the seam.' }),
  tollStone: f({ ...T1('Resolve'), name: 'Toll Stone', material: 'belfryStone', kills: 3, cost: f({ belfryStone: 4, stone: 8, lumenDust: 4 }),
    text: 'A dressed stone on a cord. It hums when anything strikes you.' }),
  rimBand: f({ ...T1('Vigor'), name: 'Rim Band', material: 'hoopShard', kills: 3, cost: f({ hoopShard: 4, cinderIron: 10, lumenDust: 4 }),
    text: 'A bronze band hammered from the Hoopwarden\'s rim, warm against the arm.' }),
  keystoneCharm: f({ ...T1('Might'), name: 'Keystone Charm', material: 'mortarKeystone', kills: 3, cost: f({ mortarKeystone: 4, stone: 10, lumenDust: 4 }),
    text: 'The Wallwright\'s wedge cut small, heavy as a fist.' }),
  spinnersSpool: f({ ...T1('Finesse'), name: 'Spinner\'s Spool', material: 'kiteSilk', kills: 3, cost: f({ kiteSilk: 4, wood: 10, lumenDust: 4 }),
    text: 'A wooden spool wound with Kite Silk; the thread pays out quicker than the hand.' }),
  // phase 2 (2026-12-28): the Gnomon, the Lodestar Keel, the Sidelong, the Stormwheel, the Errata and the Hitchcrown's Crown Ribbon
  hourLens: f({ ...T1('Focus'), name: 'Hour Lens', material: 'gnomonGlass', kills: 3, cost: f({ gnomonGlass: 4, lumenDust: 6 }),
    text: 'A disc of Gnomon Glass in a brass ring. The sliver of shadow in it always points to noon.' }),
  lodestonePendant: f({ ...T1('Resolve'), name: 'Lodestone Pendant', material: 'lodeIron', kills: 3, cost: f({ lodeIron: 4, cinderIron: 10, lumenDust: 4 }),
    text: 'A nugget of Lode Iron on a chain that hangs a little toward home, whichever way you turn.' }),
  cornerCharm: f({ stat: 'Finesse', add: 2, adds: f({ Finesse: 1, Vigor: 1 }), name: 'Corner Charm', material: 'sidelongSinew', kills: 3, cost: f({ sidelongSinew: 4, wood: 10, lumenDust: 4 }),
    text: 'A knot of Sidelong Sinew tied round a peg. It tightens a little when something comes at you from the side.' }),
  hailheartLocket: f({ ...T1('Vigor'), name: 'Hailheart Locket', material: 'hailheartShard', kills: 3, cost: f({ hailheartShard: 4, stone: 8, lumenDust: 4 }),
    text: 'A Hailheart facet shut in a pewter locket, cold and wet against the chest, and the heart beats steadier for it.' }),
  giltBookmark: f({ stat: 'Focus', add: 2, adds: f({ Focus: 1, Resolve: 1 }), name: 'Gilt Bookmark', material: 'giltLeaf', kills: 3, cost: f({ giltLeaf: 4, wood: 8, lumenDust: 4 }),
    text: 'A strip of the Errata\'s Gilt Leaf, pressed flat. The page it marks never changes.' }),
  ribbonCharm: f({ ...T1('Might'), name: 'Ribbon Charm', material: 'crownRibbon', kills: 3, cost: f({ crownRibbon: 4, cinderIron: 8, lumenDust: 4 }),
    text: 'A length of Crown Ribbon wound round the wrist. It pulls tight when you swing.' }),
  // the three new world beasts (Tim, 2026-12-29): a trophy each, at most +2 as every trophy
  quillClasp: f({ ...T1('Might'), name: 'Quill Clasp', material: 'gnashQuill', kills: 3, cost: f({ gnashQuill: 4, cinderIron: 8, lumenDust: 4 }),
    text: 'Three Gnash Quills bound in a ring of red hide. The barbs bristle when your blood is up.' }),
  treadStone: f({ stat: 'Vigor', add: 2, adds: f({ Vigor: 1, Resolve: 1 }), name: 'Tread Stone', material: 'jokaIron', kills: 3, cost: f({ jokaIron: 4, stone: 8, lumenDust: 4 }),
    text: 'A flat stone from the Joka\'s footprint with a band of its Forge-Iron round it. It is always a little warm, and heavier than it looks.' }),
  moonClaw: f({ stat: 'Finesse', add: 2, adds: f({ Finesse: 1, Focus: 1 }), name: 'Moon Claw', material: 'lumenFur', kills: 3, cost: f({ lumenFur: 4, wood: 8, lumenDust: 4 }),
    text: 'A pale claw wrapped in Lumen Fur. In the dark it shows you where your next step will land.' }),
});
// The attributes a trophy raises, as words ("+2 Focus", "+1 Finesse +1 Vigor").
export const trophyWords = (T) => Object.entries(T?.adds || {}).map(([k, n]) => `+${n} ${k}`).join(' ');
export const TROPHY_IDS = f(Object.keys(BOSS_TROPHIES));
export const TROPHY_MAX_ADD = 2; // the design's guardrail: no trophy gives more

// COATINGS (phase 2): worked onto her blade, one at a time (save.bossForge.coat { kind, hits }); each of her own melee hits that
// lands (game.ts landHit, hit-cast-passives.ts isMeleeSource) lays its effect and spends one of `hits`. A new coating takes the
// old one's place. Never a tool's shot, a spell, the Hod Mortar or a proc.
//   silk       (Tim, 2026-12-29: "Silk coating makes your weapon's hits build Encumbered") each hit fills the foe's Encumbered
//              meter (hit-cast-passives.ts ENCUMBERED, through game.pullBuild, as a pull's damage does) by `encumber.share` of the
//              health it took, bosses too; Encumbered itself never slows, so a light slow stays (`slow.factor` for `slow.ms`)
//   sinew      `cripple` Cripple stacks (cripple.ts, its caps by class; its strength the weapon's Finesse bonus)
//   meltwater  Soaked for `soak` s (cloudfront.ts: what the Cloudfront's rain, Rime Rounds and the Gourd read)
//   ember      burning for `burn.ms` at `burn.share` of the hit a second (Ignite's own share)
export const COATINGS = f({
  silk: f({ id: 'silk', name: 'Silk Coating', material: 'kiteSilk', hits: 40, encumber: f({ share: 1 }), slow: f({ factor: .85, ms: 1000 }), text: 'Your melee hits build Encumbered, as a pull does (bosses too), and slow foes a little (15% for 1 s).' }),
  sinew: f({ id: 'sinew', name: 'Sinew Wrap', material: 'sidelongSinew', hits: 40, cripple: 1, text: 'Your melee hits lay a Cripple stack.' }),
  meltwater: f({ id: 'meltwater', name: 'Meltwater Coating', material: 'hailheartShard', hits: 40, soak: 3, text: 'Your melee hits leave foes Soaked for 3 s.' }),
  ember: f({ id: 'ember', name: 'Ember Coating', material: 'ashScale', hits: 40, burn: f({ ms: 2000, share: .25 }), text: 'Your melee hits set foes burning for 2 s.' }),
  // Gnashmane's (2026-12-29): its festering bite worked onto her blade. Each hit lays a Rot crack on the foe (the Void Rounds' Fracture mark,
  // fractureFoe with `rot`: up to `rot.max` for `rot.ms` after the last, each letting `rot.taken` more of all her damage through, boss-like
  // foes `rot.bossShare` of it). One mark a foe: a later Void or Rot crack takes the window and its own share.
  rot: f({ id: 'rot', name: 'Rot Coating', material: 'gnashQuill', hits: 40, rot: f({ taken: .03, max: 5, ms: 4000, bossShare: .5 }), text: 'Your melee hits rot the foe: up to 5 marks for 4 s, each letting 3% more of all your damage through (bosses half).' }),
});
export const COATING_IDS = f(Object.keys(COATINGS));
// What each round kind does, as words (the cards and the loaded-round line).
export const ROUND_TEXT = f({
  snare: 'Hits slow; the third hit in 3 s roots (once per 4 s a foe). Bosses are only slowed.',
  peal: 'Hits stagger; a boss is knocked back a little instead.',
  crease: 'Each shot passes through one more foe.',
  sinew: 'Each hit lays a Cripple stack.',
  ballast: 'Heavier shots (×1.15) that knock ordinary and elite foes back.',
  sunglass: 'Each hit sets the foe burning for 2 s.',
  rime: 'Hits slow by 25%; a Soaked foe is frozen 0.4 s (once per 4 s a foe). Bosses are only slowed.',
  leafcut: 'Each hit arcs 30% of its damage to one nearby foe.',
  lightspike: (() => { const L = ROUND_KINDS.lightspike.lightspike; return `Each hit drives a spike of light through the foe: ${Math.round(L.share * 100)}% of the hit to up to ${L.foes} foes in a lane ${L.length} tiles behind it, and a short stagger to the one struck (not a boss).`; })(),
  conduit: (() => { const C = ROUND_KINDS.conduit.conduit; return `Each hit arcs ${Math.round(C.share * 100)}% of its damage to up to ${C.chain} other foes within ${C.reach} tiles, and sets the foe struck smouldering for ${C.burn.ms / 1000} s.`; })(),
  void: (() => { const F = ROUND_KINDS.void.void.fracture, P = Math.round(F.taken * 100); return `Each hit Fractures the foe (bosses too): up to ${F.max} cracks for ${F.ms / 1000} s, each letting ${P}% more of all your damage through (bosses ${Math.round(F.taken * F.bossShare * 100)}%). A braced foe's guard turns aside ${Math.round(ROUND_KINDS.void.void.guard.pierce * 100)}% less of the blow.`; })(),
});

// RECIPES that are not the existing cosmetics: rounds, coatings, trophies, the Hod Mortar and its shells, and the Sunglass skins,
// by id (`kind` the round kind, `makes` the rounds a batch; `coat` the coating; `skin` the cosmetic it makes; `mortar` the item,
// `shells` a batch of shells). `tier`: the BOSS_FORGE.tiers entry that opens it (1 at ring 250, 2 at ring 500). `later`: listed
// before its material is in the game; never shown or made.
const rounds = (kind, material, tier) => f({ group: 'rounds', kind, makes: 25, material, kills: 1, tier, cost: f({ [material]: 1, cinderIron: 6 }) });
const coating = (coat, tier) => f({ group: 'coating', coat, material: COATINGS[coat].material, kills: 1, tier, cost: f({ [COATINGS[coat].material]: 1, lumenDust: 4 }) });
export const SUNGLASS = f({ cost: f({ gnomonGlass: 3, lumenDust: 4 }), kills: 1 }); // a Sunglass skin, one for each weapon and tool type
export const GILT = f({ cost: f({ giltLeaf: 3, lumenDust: 4 }), kills: 1 }); // a Gilt weapon skin, one for each weapon (phase 3)
export const ART_ARMOUR = f({ // the art armour skins (phase 3): palette and accent only
  gilt: f({ kills: 3, cost: f({ giltLeaf: 6, lumenDust: 8 }) }),
  quillmane: f({ kills: 3, cost: f({ gnashQuill: 6, cinderIron: 10, lumenDust: 4 }) }), // the three new world beasts (2026-12-29)
  forgeback: f({ kills: 3, cost: f({ jokaIron: 6, stone: 12, lumenDust: 4 }) }),
  lumenpelt: f({ kills: 3, cost: f({ lumenFur: 6, wood: 8, lumenDust: 6 }) }),
  masonsHod: f({ kills: 3, cost: f({ mortarKeystone: 6, stone: 12, lumenDust: 4 }) }),
  lamplighter: f({ kills: 3, cost: f({ kiteSilk: 6, wood: 8, lumenDust: 4 }) }),
});
export const FORGE_RECIPES = f({
  'snare-rounds': rounds('snare', 'kiteSilk', 1),
  'peal-rounds': rounds('peal', 'belfryStone', 1),
  ...Object.fromEntries(TROPHY_IDS.map((id) => [`trophy:${id}`, f({ group: 'trophy', trophy: id, material: BOSS_TROPHIES[id].material, kills: BOSS_TROPHIES[id].kills, tier: 1, cost: BOSS_TROPHIES[id].cost })])),
  // phase 2 (2026-12-28)
  'crease-rounds': rounds('crease', 'netFragment', 1),
  'sinew-barbs': rounds('sinew', 'sidelongSinew', 1),
  'ballast-rounds': rounds('ballast', 'lodeIron', 2),
  'sunglass-rounds': rounds('sunglass', 'gnomonGlass', 2),
  'rime-rounds': rounds('rime', 'hailheartShard', 2),
  'leafcut-rounds': rounds('leafcut', 'giltLeaf', 2),
  'void-rounds': rounds('void', 'voidGlass', 2),
  'silk-coating': coating('silk', 1),
  'sinew-wrap': coating('sinew', 2),
  'meltwater-coating': coating('meltwater', 1),
  'ember-coating': coating('ember', 2),
  'hod-mortar': f({ group: 'item', mortar: true, name: HOD_MORTAR.name, material: 'mortarKeystone', kills: 3, tier: 2, cost: f({ mortarKeystone: 6, cinderIron: 12, lumenDust: 4 }) }),
  'hod-shells': f({ group: 'item', shells: 5, name: `${HOD_MORTAR.shell}s ×5`, material: 'mortarKeystone', kills: 3, tier: 2, cost: f({ cinderIron: 15, lumenDust: 5 }) }), // 3 iron and 1 dust a shell
  ...Object.fromEntries(COSMETIC_FORGED.map((c) => [c.id, f({ group: 'cosmetic', skin: c.id, name: c.name, material: 'gnomonGlass', kills: SUNGLASS.kills, tier: 1, cost: SUNGLASS.cost })])),
  // phase 3 (2026-12-29): the mounts (into the stable for good) and the art skins
  'hodback': f({ group: 'mount', mount: 'hodback', name: 'Hodback', material: 'mortarKeystone', kills: 5, tier: 2, cost: f({ mortarKeystone: 12, stone: 30, cinderIron: 20, lumenDust: 6 }) }),
  'little-keel': f({ group: 'mount', mount: 'littleKeel', name: 'Little Keel', material: 'lodeIron', kills: 4, tier: 2, cost: f({ lodeIron: 10, cinderIron: 20, lumenDust: 10, gnomonGlass: 2 }) }),
  // the new beasts (2026-12-29): a round or coating each (tier 2: build-changers) and the Lynx Engine, a mount of all four cats' parts
  // (Tim: "if you get all the components for the Gnashmane, the Stalker, the Questing Beast and the Lumenlynx... a mechanical quadruped,
  // a robot lynx you can ride"): `killsBy` gates it on kills of each (codex.kills by kind), `cards` lists it on each of their cards.
  'lightspike-rounds': rounds('lightspike', 'lumenFur', 2),
  'conduit-rounds': rounds('conduit', 'jokaIron', 2),
  'rot-coating': coating('rot', 2),
  'lynx-engine': f({ group: 'mount', mount: 'lynxEngine', name: 'Lynx Engine', material: 'lumenFur', kills: 2, tier: 2,
    killsBy: f({ lumenLynx: 2, gnashmane: 2, stalker: 2, questingBeast: 1 }), cards: f(['lumenFur', 'gnashQuill', 'stalkerSilver', 'questingHorn']),
    cost: f({ lumenFur: 8, gnashQuill: 6, stalkerSilver: 6, questingHorn: 2, cinderIron: 24, lumenDust: 10 }) }),
  ...Object.fromEntries(COSMETIC_FORGED_ART.filter((c) => c.type !== 'armour').map((c) => [c.id, f({ group: 'cosmetic', skin: c.id, name: c.name, material: 'giltLeaf', kills: GILT.kills, tier: 1, cost: GILT.cost })])),
  ...Object.fromEntries(FORGE_ARMOUR_IDS.map((k) => { const L = FORGE_ARMOUR_LOOKS[k]; return [L.id, f({ group: 'cosmetic', skin: L.id, name: L.name, material: L.material, kills: ART_ARMOUR[k].kills, tier: 1, cost: ART_ARMOUR[k].cost })]; })),
});

// ---------------------------------------------------------------- the save
const whole = (v, max = BOSS_FORGE.maxMade) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const have = (save, k) => whole(save?.materials?.[k]);
export const bossForgeReach = (save) => farthest(save);
export const bossForgeOpen = (save) => save?.bossForge?.unlocked === true;
// The highest tier open to her (0 before ring 250, 1, 2): tiers open in order, so `deep` counts only with `unlocked`.
export function bossForgeTier(save) { const F = save?.bossForge; let n = 0; for (const T of BOSS_FORGE.tiers) { if (F?.[T.key] !== true) break; n++; } return n; }
// The tier that opens recipe `id` (the existing boss skins and helmets, and anything untagged: tier 1).
export const recipeTier = (id) => { const t = Object.hasOwn(FORGE_RECIPES, id) ? Math.floor(Number(FORGE_RECIPES[id].tier)) : 1; return t >= 1 && t <= BOSS_FORGE.tiers.length ? t : 1; };
// '' when recipe `id`'s tier is open to her; else the words for when it opens ("Opens past ring 500").
export const recipeTierGate = (save, id) => { const t = recipeTier(id); return bossForgeTier(save) >= t ? '' : BOSS_FORGE.text.tierLocked(BOSS_FORGE.tiers[t - 1].ring); };
function journalLine(save, T) {
  const j = save?.narrative?.journal; if (!Array.isArray(j) || j.some((q) => q?.recordId === T.recordId)) return;
  j.push({ recordId: T.recordId, instanceKey: `record:${T.recordId}`, title: T.journalTitle, text: T.journal, provenance: 'original' });
}
// Opens every tier up to (and including) those her reach `d` has passed, in order; returns the tiers newly opened.
function openTiers(save, F, d) {
  const out = []; for (const T of BOSS_FORGE.tiers) { if (!(d > T.ring)) break; if (F[T.key] !== true) { F[T.key] = true; journalLine(save, T); out.push(T); } }
  return out;
}
// The record made sound (freshSave, migrateSave): unknown fields kept; trophies only known ids; worn only an owned one. A journey
// already past the ring unlocks here (and gains its Journal line).
export function ensureBossForge(save) {
  if (!save || typeof save !== 'object') return null;
  const raw = plain(save.bossForge) ? save.bossForge : {}, made = {}, trophies = {};
  if (plain(raw.made)) for (const k in raw.made) { const n = whole(raw.made[k]); if (n > 0 && k.length <= 64) made[k] = n; }
  if (plain(raw.trophies)) for (const id of TROPHY_IDS) if (raw.trophies[id] === true) trophies[id] = true;
  const worn = typeof raw.worn === 'string' && trophies[raw.worn] ? raw.worn : null;
  const unlocked = raw.unlocked === true;
  // tier 2 (2026-12-29): a journey the old rule opened (one gate, past ring 500, before `deep` was written) keeps every recipe
  const deep = unlocked && (raw.deep === true || !('deep' in raw));
  const out = { ...raw /* unknown fields kept */, v: BOSS_FORGE.v, unlocked, deep, made, trophies, worn };
  // phase 2, written only once used: the coating on her blade ({ kind, hits } or null) and the Hod Mortar made (true or false)
  if ('coat' in raw) { const c = raw.coat, K = plain(c) && typeof c.kind === 'string' && Object.hasOwn(COATINGS, c.kind) ? COATINGS[c.kind] : null, n = K ? whole(c.hits, K.hits) : 0; out.coat = K && n > 0 ? { ...c, kind: K.id, hits: n } : null; }
  if ('mortar' in raw) out.mortar = raw.mortar === true;
  ensureMortarShells(save);
  save.bossForge = out; ensureForgedMounts(save); // phase 3: the forged mounts in the stable made sound (one the record made and the stable lost is put back)
  if (out.deep && !('deep' in raw)) journalLine(save, BOSS_FORGE.tiers[1]); // the old-rule journey: its deeper recipes' line
  if (!out.deep) openTiers(save, out, bossForgeReach(save));
  save.bossForge = out; return out;
}
const forgeOf = (save) => (plain(save.bossForge) && plain(save.bossForge.made) && plain(save.bossForge.trophies) ? save.bossForge : ensureBossForge(save));
// The coating on her blade now ({ kind, hits }), or null.
export function bladeCoat(save) { const c = save?.bossForge?.coat; return plain(c) && Object.hasOwn(COATINGS, c.kind) && c.hits > 0 ? c : null; }
// A section first explored at (rx, ry) (game.ts, overworld): past a tier's ring, that tier opens. Returns the notice (both tiers'
// words if one step opens both), or null; each tier's notice comes once.
const FIRST_RING = BOSS_FORGE.tiers[0].ring;
export function bossForgeReached(save, rx, ry) {
  if (!save || save.bossForge?.deep === true) return null;
  const d = Math.hypot(Number(rx) || 0, Number(ry) || 0); if (!(d > FIRST_RING)) return null;
  const opened = openTiers(save, forgeOf(save), d); if (!opened.length) return null;
  return { title: BOSS_FORGE.text.title, detail: opened.map((T) => T.notice).join(' '), kind: 'discovery' };
}

// ---------------------------------------------------------------- materials and cards
const MATERIAL_INFO = f(Object.fromEntries([
  ...Object.entries(BOSS_MATERIALS).map(([k, m]) => [k, f({ name: m.name, word: m.word, boss: m.boss, text: m.text })]),
  ...Object.entries(HELMET_MATERIALS).map(([k, m]) => [k, f({ name: m.name, word: m.word, boss: m.beast, text: m.text })]),
]));
export const FORGE_MATERIALS = f(Object.keys(MATERIAL_INFO));
export const materialInfo = (k) => MATERIAL_INFO[k] || null;
export const bossName = (k) => BOSS_FORGE.bossNames[MATERIAL_INFO[k]?.boss] || 'boss';
export const wordOf = (k) => MATERIAL_INFO[k]?.word || BOSS_FORGE.commons[k] || BOSS_FORGE.laterMaterials[k] || k;
// Kills of the boss that leaves material `k` (save.codex.kills, by its kind).
export function bossKills(save, k) { const b = MATERIAL_INFO[k]?.boss; return b ? whole(save?.codex?.kills?.[b]) : 0; }
// A card for each material held now or whose boss she has felled.
export const forgeCardMaterials = (save) => FORGE_MATERIALS.filter((k) => have(save, k) > 0 || bossKills(save, k) > 0);
// A recipe gated on several bosses' kills, as words ("2 Lumenlynx, 2 Gnashmane, 2 Stalker and 1 Questing Beast kills").
export function killsByText(by) { const parts = Object.entries(by || {}).map(([b, n]) => `${n} ${BOSS_FORGE.bossNames[b] || b}`); return parts.length ? `${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]} kills` : ''; }
export const costText = (cost) => Object.entries(cost || {}).map(([k, n]) => `${n} ${wordOf(k)}`).join(', ');
const missingOf = (save, cost) => Object.entries(cost || {}).filter(([k, n]) => have(save, k) < n).map(([k, n]) => `${n - have(save, k)} more ${wordOf(k)}`);
// A recipe shown in the game: not `later`, and its material is in the game.
export const recipeShown = (id) => { const R = FORGE_RECIPES[id]; return !!R && !R.later && !!MATERIAL_INFO[R.material]; };
// The recipes on material `k`'s card: [{ id, group, name, cost, kills, ... }] (the cosmetics delegate to their crafters).
export function cardRecipes(save, k) {
  const out = [];
  for (const id of Object.keys(BOSS_SKIN_RECIPES)) { const R = BOSS_SKIN_RECIPES[id]; if (!R[k]) continue; const s = cosmetic(id); if (!s) continue;
    out.push({ id, group: 'cosmetic', cosmetic: 'skin', name: s.name, cost: R, kills: 0, owned: ownsSkin(save, id), gate: skinGateOpen(save, id) ? '' : skinGateLabel(id) }); }
  for (const id of Object.keys(BOSS_HELMET_RECIPES)) { const R = BOSS_HELMET_RECIPES[id]; if (!R[k]) continue; const s = cosmetic(id); if (!s) continue;
    out.push({ id, group: 'cosmetic', cosmetic: 'helmet', name: s.name, cost: R, kills: 0, owned: ownsSkin(save, id), gate: '' }); }
  const shownSkins = [...sunglassShown(save), ...giltShown(save)];
  for (const id of Object.keys(FORGE_RECIPES)) { const R = FORGE_RECIPES[id]; if ((R.material !== k && !R.cards?.includes(k)) || !recipeShown(id)) continue;
    if (R.group === 'rounds') out.push({ id, group: 'rounds', name: `${ROUND_KINDS[R.kind].name} ×${R.makes}`, kind: R.kind, makes: R.makes, cost: R.cost, kills: R.kills, owned: false, gate: '', text: ROUND_TEXT[R.kind] || '' });
    else if (R.group === 'coating') { const C = COATINGS[R.coat]; out.push({ id, group: 'coating', name: `${C.name} ×${C.hits} hits`, coat: R.coat, cost: R.cost, kills: R.kills, owned: false, gate: '', text: C.text }); }
    else if (R.group === 'trophy') { const T = BOSS_TROPHIES[R.trophy]; out.push({ id, group: 'trophy', name: T.name, trophy: R.trophy, stat: T.stat, add: T.add, words: trophyWords(T), cost: R.cost, kills: R.kills, owned: trophyOwned(save, R.trophy), gate: '' }); }
    else if (R.group === 'item' && R.mortar) out.push({ id, group: 'item', name: R.name, cost: R.cost, kills: R.kills, owned: save?.bossForge?.mortar === true, gate: '', text: HOD_MORTAR.text });
    else if (R.group === 'item' && R.shells) { if (save?.bossForge?.mortar === true) out.push({ id, group: 'item', name: R.name, cost: R.cost, kills: R.kills, owned: false, gate: '', text: `${mortarShells(save)} carried (at most ${HOD_MORTAR.cap}).` }); }
    else if (R.group === 'mount') { const M = FORGE_MOUNTS[R.mount]; out.push({ id, group: 'mount', name: R.name, mount: R.mount, cost: R.cost, kills: R.kills, ...(R.killsBy ? { killsBy: R.killsBy } : {}), owned: forgedOwned(save, R.mount), gate: '', text: M.text }); }
    else if (R.group === 'cosmetic' && R.skin && (shownSkins.includes(R.skin) || ownsSkin(save, R.skin) || FORGE_ARMOUR_IDS.some((k) => FORGE_ARMOUR_LOOKS[k].id === R.skin))) out.push({ id, group: 'cosmetic', cosmetic: 'forged', name: R.name, cost: R.cost, kills: R.kills, owned: ownsSkin(save, R.skin), gate: '' }); }
  for (const r of out) { const g = recipeTierGate(save, r.id); r.tier = recipeTier(r.id); r.tierGate = r.owned ? '' : g; } // tier 2 before ring 500: greyed out
  return out;
}
// The Sunglass skins a card offers now: the one for the weapon in hand's type and the one for the tool's (cosmetics.ts
// equippedType), so the card stays two rows long whatever she carries. One already made is listed as owned.
export function sunglassShown(save) {
  const out = [];
  for (const slot of ['primary', 'secondary']) { const t = equippedType(save, slot), id = t ? `sunglass:${t}` : ''; if (id && FORGE_RECIPES[id] && !out.includes(id)) out.push(id); }
  return out;
}
// The Gilt weapon skin a card offers now (phase 3): the one for the weapon in hand's type (one row).
export function giltShown(save) { const t = equippedType(save, 'primary'), id = t ? `gilt:${t}` : ''; return id && FORGE_RECIPES[id] ? [id] : []; }
// What stands between her and making recipe `id`: [] when it can be made now.
export function forgeMissing(save, id) {
  if (BOSS_SKIN_RECIPES[id]) return [...(skinGateOpen(save, id) ? [] : [skinGateLabel(id)]), ...recipeMissing(save, id)];
  if (BOSS_HELMET_RECIPES[id]) return helmetRecipeMissing(save, id);
  const R = FORGE_RECIPES[id]; if (!R || !recipeShown(id)) return ['not a recipe Sela knows'];
  const out = [], k = bossKills(save, R.material), gate = recipeTierGate(save, id);
  if (gate) out.push(`ring ${BOSS_FORGE.tiers[recipeTier(id) - 1].ring} passed`); // the tier first; the kill gates stay on top of it
  if (R.shells && save?.bossForge?.mortar !== true) out.push(`the ${HOD_MORTAR.name} made first`);
  if (R.killsBy) { for (const [b, need] of Object.entries(R.killsBy)) { const n = whole(save?.codex?.kills?.[b]); if (n < need) out.push(`${need - n} more ${BOSS_FORGE.bossNames[b] || b} ${need - n === 1 ? 'kill' : 'kills'}`); } } // several bosses' kills (the Lynx Engine)
  else if (k < R.kills) out.push(`${R.kills - k} more ${bossName(R.material)} ${R.kills - k === 1 ? 'kill' : 'kills'}`);
  return out.concat(missingOf(save, R.cost));
}
// Makes recipe `id` at the forge. Returns { ok, message }; nothing is spent unless it is made.
export function craftForge(save, id) {
  if (!save) return { ok: false, message: 'That cannot be made.' };
  if (!bossForgeOpen(save)) return { ok: false, message: `${BOSS_FORGE.text.locked}.` };
  if (BOSS_SKIN_RECIPES[id]) return countMade(save, id, craftBossSkin(save, id));
  if (BOSS_HELMET_RECIPES[id]) return countMade(save, id, craftHelmet(save, id));
  const R = FORGE_RECIPES[id]; if (!R || !recipeShown(id)) return { ok: false, message: 'Sela does not know that recipe.' };
  const name = R.group === 'rounds' ? ROUND_KINDS[R.kind].name : R.group === 'coating' ? COATINGS[R.coat].name : R.group === 'trophy' ? BOSS_TROPHIES[R.trophy].name : R.name;
  if (R.group === 'trophy' && trophyOwned(save, R.trophy)) return { ok: false, message: `The ${name} is already yours.` };
  if (R.mortar && save.bossForge?.mortar === true) return { ok: false, message: `The ${name} is already yours.` };
  if (R.skin && ownsSkin(save, R.skin)) return { ok: false, message: `The ${name} is already yours.` };
  if (R.mount && forgedOwned(save, R.mount)) return { ok: false, message: `The ${name} is already in your stable.` };
  { const gate = recipeTierGate(save, id); if (gate) return { ok: false, message: `The ${name}: ${gate}.` }; }
  if (R.shells && mortarShells(save) + R.shells > HOD_MORTAR.cap) return { ok: false, message: `You carry as many shells as you can (${HOD_MORTAR.cap}).` };
  const missing = forgeMissing(save, id); if (missing.length) return { ok: false, message: `The ${name} needs ${missing.join(', ')}.` };
  const m = (save.materials ||= {}); for (const [k, n] of Object.entries(R.cost)) m[k] = have(save, k) - n;
  if (R.group === 'rounds') {
    const r = ensureRounds(save); const sp = plain(r.special) ? r.special : (r.special = {});
    sp[R.kind] = Math.min(ROUNDS.max, whole(sp[R.kind], ROUNDS.max) + R.makes);
    const loadNow = !r.load; if (loadNow) r.load = R.kind;
    return countMade(save, id, { ok: true, message: `Sela packs ${R.makes} ${name}: ${sp[R.kind]} held.${loadNow ? ` Loaded: your firing tools spend them first.` : ` Load them from the Boss Forge to fire them first.`}` });
  }
  const F = forgeOf(save);
  if (R.group === 'coating') { const C = COATINGS[R.coat], was = bladeCoat(save); F.coat = { kind: C.id, hits: C.hits };
    return countMade(save, id, { ok: true, message: `Sela works the ${C.name} onto your blade: ${C.hits} melee hits.${was && was.kind !== C.id ? ` It takes the ${COATINGS[was.kind].name}'s place.` : ''}` }); }
  if (R.mortar) { F.mortar = true; const c = (save.consumables ||= {}); c[HOD_MORTAR.item] = Math.min(HOD_MORTAR.cap, mortarShells(save) + 5);
    return countMade(save, id, { ok: true, message: `Sela builds you the ${HOD_MORTAR.name}, with 5 shells. Set it on a slot set to Item (Pack → Supplies) and press it to lob a shell.` }); }
  if (R.shells) { const c = (save.consumables ||= {}); c[HOD_MORTAR.item] = Math.min(HOD_MORTAR.cap, mortarShells(save) + R.shells);
    return countMade(save, id, { ok: true, message: `Sela packs ${R.shells} shells: ${mortarShells(save)} carried.` }); }
  if (R.mount) { const m = grantForgeMount(save, R.mount);
    return countMade(save, id, { ok: true, message: `Sela builds you the ${name}: it is in your stable for good. Hold Act in the open to call it.`, mount: m?.id }); }
  if (R.skin) { const s = cosmetic(R.skin); grantSkin(save, R.skin); wearSkin(save, s.type, R.skin);
    return countMade(save, id, { ok: true, message: `The ${s.name} is made and worn. Change it from Pack → Wardrobe (${cosmeticType(s.type)?.name}).` }); }
  F.trophies[R.trophy] = true;
  return countMade(save, id, { ok: true, message: `The ${name} is made. Wear it above: ${trophyWords(BOSS_TROPHIES[R.trophy])} while worn.` });
}
function countMade(save, id, r) { if (r?.ok) { const F = forgeOf(save); F.made[id] = Math.min(BOSS_FORGE.maxMade, whole(F.made[id]) + 1); } return r; }

// ---------------------------------------------------------------- trophies
export const trophyOwned = (save, id) => save?.bossForge?.trophies?.[id] === true;
export const wornTrophy = (save) => { const id = save?.bossForge?.worn; return typeof id === 'string' && save.bossForge.trophies?.[id] === true ? id : null; };
// Wear trophy `id` (null: take it off). One at a time: wearing one takes off the other. Returns { ok, message }.
export function wearTrophy(save, id) {
  const F = forgeOf(save);
  if (id == null) { const was = F.worn; F.worn = null; return { ok: true, message: was ? `The ${BOSS_TROPHIES[was]?.name || 'trophy'} is put away.` : 'No trophy worn.' }; }
  const T = BOSS_TROPHIES[id]; if (!T || !F.trophies[id]) return { ok: false, message: 'That trophy is not yours yet.' };
  F.worn = id; return { ok: true, message: `${T.name} worn: ${trophyWords(T)}.` };
}
const STAT_KEYS = f(['Might', 'Finesse', 'Focus', 'Vigor', 'Resolve']), EMPTY = f({});
const WORN_STATS = { Might: 1, Finesse: 1, Focus: 1, Vigor: 1, Resolve: 1 }; // the one reused object trophyStats hands out
// The attributes as characterStats reads them: save.stats itself with no trophy worn; else one reused object, save.stats plus the
// worn trophy's `add` (never written to save.stats).
export function trophyStats(save) {
  const s = save?.stats || EMPTY, id = wornTrophy(save); if (!id) return s;
  const T = BOSS_TROPHIES[id]; let left = TROPHY_MAX_ADD; // never more than the guardrail in all, however the table reads
  for (let i = 0; i < STAT_KEYS.length; i++) { const k = STAT_KEYS[i]; WORN_STATS[k] = s[k]; }
  for (let i = 0; i < STAT_KEYS.length; i++) { const k = STAT_KEYS[i], n = Math.min(left, Math.max(0, Number(T.adds[k]) || 0)); if (!(n > 0)) continue; WORN_STATS[k] = Math.max(1, Number(s[k]) || 1) + n; left -= n; }
  return WORN_STATS;
}

// ---------------------------------------------------------------- rounds and coatings on the foe (game.ts landHit)
// Per-foe records (Snare's hit count and root cooldown, Peal's and Ballast's knockback cooldowns, Rime's freeze cooldown), keyed
// by the foe: nothing kept for a foe that is gone, nothing per frame. A reload forgets them (as cloudfront.ts Soaked): a foe's
// next root or freeze waits at most one count again.
const SNARE = new WeakMap(), PEAL = new WeakMap(), BALLAST = new WeakMap(), RIME = new WeakMap();
const isBossClass = (e, cls) => cls === 'boss' || cls === 'revenant' || !!e?.boss || !!e?.worldBeast;
function slowFoe(e, factor, until) { const q = e.glyphSlow; if (q && typeof q === 'object') { q.until = Math.max(Number(q.until) || 0, until); q.factor = Math.min(Number(q.factor) || 1, factor); } else e.glyphSlow = { until, factor }; }
// The game's own burning (glyphs.ts Ignite, e.glyphBurn): `dps` from the hit's health `actual` x `share`, for `ms`.
function burnFoe(e, actual, share, ms, now) { const b = e.glyphBurn, dps = Math.max(1, Math.round(Math.max(0, Number(actual) || 0) * share));
  if (b && typeof b === 'object') { b.until = Math.max(Number(b.until) || 0, now + ms); b.dps = Math.max(Number(b.dps) || 0, dps); } else e.glyphBurn = { until: now + ms, dps, tick: 0 }; }
// `world` (game.ts landHit's one reused object; a bare function is taken as `nudge`, phase 1's form):
//   nudge(e, dx, dy)          a push that respects walls (game.ts glyphWorld)
//   cripple(e, n, melee)      Cripple stacks laid as the Wayfarer's (game.ts crippleFoe; the weapon's strength for a coating)
//   strike(e, amount, from)   a plain blow of `amount` health from foe `from` (Leafcut's arc: game.ts glyphWorld damage + its arc)
//   enemies                   the foes (Leafcut's arc picks among them)
const NO_WORLD = f({});
const worldOf = (w) => (typeof w === 'function' ? { nudge: w } : w && typeof w === 'object' ? w : NO_WORLD);
// The one nearest other live foe within `reach` tiles of `e` (Leafcut), or null.
export function arcTarget(e, enemies, reach) {
  let best = null, bd = reach; if (!Array.isArray(enemies)) return null;
  for (const q of enemies) { if (!q || q === e || q.dead || q.untargetable || q.hidden || !(q.hp > 0) || q.isPlayer) continue; const d = Math.hypot((q.x || 0) - (e.x || 0), (q.y || 0) - (e.y || 0)); if (d <= bd) { bd = d; best = q; } }
  return best;
}
// The `skip`+1th nearest other live foe within `reach` tiles of `e` (the Conduit Rounds' chain: no list kept; the chain is at most 2).
function arcTargetNot(e, enemies, reach, skip) {
  if (!Array.isArray(enemies)) return null; let lo = -1;
  for (let i = 0; i <= skip; i++) { let best = null, bd = reach + 1e-9; for (const q of enemies) { if (!q || q === e || q.dead || q.untargetable || q.hidden || !(q.hp > 0) || q.isPlayer) continue; const d = Math.hypot((q.x || 0) - (e.x || 0), (q.y || 0) - (e.y || 0)); if (d <= lo || d > bd) continue; bd = d; best = q; } if (!best) return null; if (i === skip) return best; lo = bd; }
  return null;
}
// The shot `src` (tagged `round`, its `roundSeq` shared by the copies of one round) landed on foe `e`, taking `actual` health.
// `cls`: monster-pack.ts staggerClass(e). Returns what it did ('slow', 'root', 'stagger', 'knock', 'cripple', 'burn', 'freeze',
// 'arc', 'fracture', 'spike') or ''.
export function applyRoundStatus(e, src, now, cls, world = null, actual = 0) {
  const K = ROUND_KINDS[src?.round]; if (!K || !e || e.dead || !Number.isFinite(now)) return '';
  const boss = isBossClass(e, cls), W = worldOf(world);
  if (K.snare) {
    const S = K.snare; slowFoe(e, S.slow.factor, now + S.slow.ms);
    if (boss) return 'slow'; // bosses are only slowed
    let r = SNARE.get(e); if (!r) { r = { n: 0, from: 0, seq: -1, cd: 0 }; SNARE.set(e, r); }
    if (now < r.cd) return 'slow';
    const seq = Number(src.roundSeq); if (Number.isFinite(seq) && seq === r.seq) return 'slow'; // one round's pellets or copies count once
    r.seq = Number.isFinite(seq) ? seq : -1;
    if (!(r.n > 0) || now - r.from > S.root.windowMs) { r.n = 1; r.from = now; } else r.n++;
    if (r.n < S.root.hits) return 'slow';
    r.n = 0; r.cd = now + S.root.cooldownMs; e.glyphSlow = { until: now + S.root.ms, factor: S.root.factor, snareRoot: true };
    return 'root';
  }
  if (K.peal) {
    const P = K.peal;
    if (!boss) { e.hitStun = Math.min(P.stagger.cap, Math.max(0, Number(e.hitStun) || 0) + P.stagger.s); return 'stagger'; }
    const at = PEAL.get(e) || 0; if (now < at || typeof W.nudge !== 'function') return '';
    const dx = Number(src.dx) || 0, dy = Number(src.dy) || 0, m = Math.hypot(dx, dy); if (!(m > 0)) return '';
    PEAL.set(e, now + P.knock.cooldownMs); W.nudge(e, dx / m * P.knock.boss, dy / m * P.knock.boss); return 'knock';
  }
  if (K.sinew) { if (typeof W.cripple !== 'function') return ''; W.cripple(e, K.sinew.cripple); return 'cripple'; }
  if (K.ballast) {
    const B = K.ballast.knock; if (boss || typeof W.nudge !== 'function') return ''; // a boss is never pushed by it
    const at = BALLAST.get(e) || 0; if (now < at) return '';
    const dx = Number(src.dx) || 0, dy = Number(src.dy) || 0, m = Math.hypot(dx, dy); if (!(m > 0)) return '';
    BALLAST.set(e, now + B.cooldownMs); W.nudge(e, dx / m * B.tiles, dy / m * B.tiles); return 'knock';
  }
  if (K.sunglass) { const B = K.sunglass.burn; burnFoe(e, actual, B.share, B.ms, now); return 'burn'; }
  if (K.rime) {
    const R = K.rime; slowFoe(e, R.slow.factor, now + R.slow.ms);
    if (boss || !soaked(e, now)) return 'slow'; // bosses are only slowed; only a Soaked foe freezes
    if (now < (RIME.get(e) || 0)) return 'slow';
    RIME.set(e, now + R.freeze.cooldownMs); e.glyphSlow = { until: now + R.freeze.ms, factor: R.freeze.factor, rimeFreeze: true };
    e.hitStun = Math.max(Number(e.hitStun) || 0, R.freeze.ms / 1000); return 'freeze';
  }
  if (K.leafcut) {
    const A = K.leafcut.arc, n = Math.round(Math.max(0, Number(actual) || 0) * A.share); if (!(n > 0) || typeof W.strike !== 'function') return '';
    const q = arcTarget(e, W.enemies, A.reach); if (!q) return '';
    W.strike(q, n, e); return 'arc';
  }
  if (K.lightspike) { // a spike through the foe along the shot: a share of the hit to the foes in the lane behind it (nearest first, at most `foes`)
    const L = K.lightspike, n = Math.round(Math.max(0, Number(actual) || 0) * L.share), dx = Number(src.dx) || 0, dy = Number(src.dy) || 0, m = Math.hypot(dx, dy);
    if (!boss) e.hitStun = Math.max(Number(e.hitStun) || 0, L.stagger);
    if (!(n > 0) || !(m > 0) || typeof W.strike !== 'function' || !Array.isArray(W.enemies)) return 'spike';
    const ux = dx / m, uy = dy / m; let k = 0;
    for (const q of W.enemies) { if (k >= L.foes) break; if (!q || q === e || q.dead || q.untargetable || q.hidden || !(q.hp > 0) || q.isPlayer) continue; const ox = (q.x || 0) - (e.x || 0), oy = (q.y || 0) - (e.y || 0), t = ox * ux + oy * uy;
      if (t <= 0 || t > L.length || Math.abs(ox * uy - oy * ux) > L.half) continue; k++; W.strike(q, n, e); }
    return 'spike';
  }
  if (K.conduit) { // an arc to the nearest others and a smoulder on the foe struck
    const C = K.conduit, n = Math.round(Math.max(0, Number(actual) || 0) * C.share); burnFoe(e, actual, C.burn.share, C.burn.ms, now);
    if (n > 0 && typeof W.strike === 'function') { let last = e; for (let i = 0; i < C.chain; i++) { const q = arcTargetNot(e, W.enemies, C.reach, i); if (!q) break; W.strike(q, n, last); last = q; } }
    return 'arc';
  }
  if (K.void) { e.guardPierce = K.void.guard.pierce; fractureFoe(e, now, K.void.fracture, boss); return 'fracture'; } // the guard: enemy-behaviour.ts readBlows reads it (and clears it) on the next frame
  return '';
}
// Fracture (Void Rounds): one more crack on `e` (to `F.max`), the window `F.ms` from this hit. The mark lives on the foe
// (e.fracture: { n, until, per } in the game clock's ms; `per` the share a crack lets through, `F.bossShare` of it on a boss-like
// foe), read by hit-cast-passives.ts fractureTaken without this table: one object a foe, made on its first crack and reused;
// nothing saved by design (a reload clears it, as the Queen's Etching). Returns the cracks.
export function fractureFoe(e, now, F = ROUND_KINDS.void.void.fracture, boss = false) {
  if (!e || e.dead || !Number.isFinite(now) || !F) return 0;
  const m = plain(e.fracture) ? e.fracture : (e.fracture = { n: 0, until: 0, per: 0 });
  m.n = m.until > now && m.n > 0 ? Math.min(F.max, Math.floor(m.n) + 1) : 1; m.until = now + F.ms; m.per = F.taken * (boss ? F.bossShare : 1);
  return m.n;
}
// One of her own melee hits landed on `e` for `actual` health (game.ts landHit): the coating on her blade lays its effect and
// spends one hit; the last hit takes it off. Returns { did, left, worn } in one reused object, or null with no coating.
const COAT_OUT = { did: '', left: 0, worn: '' };
export function applyCoat(save, e, actual, now, cls, world = null) {
  const c = bladeCoat(save); if (!c || !e || e.dead || !Number.isFinite(now)) return null;
  const C = COATINGS[c.kind], W = worldOf(world); let did = '';
  if (C.encumber) { if (typeof W.pull === 'function' && actual > 0) W.pull(e, actual * C.encumber.share, now); if (C.slow) slowFoe(e, C.slow.factor, now + C.slow.ms); did = 'encumber'; }
  else if (C.slow) { slowFoe(e, C.slow.factor, now + C.slow.ms); did = 'slow'; }
  else if (C.cripple) { if (typeof W.cripple === 'function') { W.cripple(e, C.cripple, true); did = 'cripple'; } }
  else if (C.soak) { soakFoe(e, now, C.soak); did = 'soak'; }
  else if (C.burn) { burnFoe(e, actual, C.burn.share, C.burn.ms, now); did = 'burn'; }
  else if (C.rot) { fractureFoe(e, now, C.rot, isBossClass(e, cls)); did = 'rot'; }
  c.hits = whole(c.hits, C.hits) - 1; COAT_OUT.did = did; COAT_OUT.left = Math.max(0, c.hits); COAT_OUT.worn = '';
  if (!(c.hits > 0)) { save.bossForge.coat = null; COAT_OUT.worn = C.name; }
  return COAT_OUT;
}

// ---------------------------------------------------------------- the forge table at the Ember Refuge
// Laid on every load of the Refuge's section, at the end of the load (game.ts, just before the Shrine of Immersion), never by the
// generator: the region and its digest are unchanged, and nothing is saved. On a free open tile right beside Sela (within
// `besideSela` of her, the one nearest `near`): inside the spacing every town amenity keeps from her (game.ts TOWN_AMENITY, townSpot),
// so no amenity placed later could ever have stood there, and townSpot leaves the table out of its reckoning: everything else
// in the Refuge stands exactly where it stood before. Before the unlock it is a cold anvil whose inspect says where the forge
// opens; after it, its Boss Forge action opens the same page as the Pack tab and Sela's own action (interactions.ts).
export const FORGE_TABLE = f({ id: 'boss-forge-table', kind: 'bossForgeTable', near: f({ x: 17, y: 18 }), besideSela: 1.5, sela: 'keeper-sela', name: 'Boss Forge',
  lit: 'Sela\'s Boss Forge, its coals banked under the hood. Work boss materials here.',
  cold: (reach) => `A cold anvil beside Sela's bench, under a soot-black hood. ${BOSS_FORGE.text.locked}. ${BOSS_FORGE.text.reach(reach)}`,
  view: f({ stone: '#4a4038', top: '#6b5c50', iron: '#2e2a28', ironLit: '#8a7d70', coal: '#ff8a3d', coalCold: '#3a3330', glow: '#ffb24a' }) });
export const isForgeTable = (o) => o?.kind === FORGE_TABLE.kind;
export function layForgeTable(map, rx, ry) {
  if (rx !== 0 || ry !== 0 || !map?.tiles?.length || map.objects?.some((o) => o.id === FORGE_TABLE.id)) return null;
  const sela = (map.objects || []).find((o) => o.id === FORGE_TABLE.sela); if (!sela) return null;
  const w = map.width || 32, N = FORGE_TABLE.near, taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  let best = null, bd = Infinity;
  for (const t of map.tiles) {
    if (!t || Math.hypot(t.x - sela.x, t.y - sela.y) > FORGE_TABLE.besideSela) continue;
    if (t.blocked || t.environment || t.buildingId || t.structure || t.x < 3 || t.y < 3 || t.x > w - 4 || t.y > w - 4 || taken.has(`${t.x},${t.y}`) || /water|lava|pit|chasm|canyon|void|shallows|dock|wall/i.test(String(t.kind))) continue;
    const d = Math.hypot(t.x - N.x, t.y - N.y); if (d < bd - 1e-9) { bd = d; best = t; }
  }
  if (!best) return null;
  const o = { id: FORGE_TABLE.id, kind: FORGE_TABLE.kind, name: FORGE_TABLE.name, x: best.x, y: best.y, state: 'ready', actions: ['bossforge', 'inspect'], settlement: 'ember-refuge' };
  (map.objects ||= []).push(o); return o;
}
export const forgeTableText = (save) => bossForgeOpen(save) ? FORGE_TABLE.lit : FORGE_TABLE.cold(bossForgeReach(save));
// The table in the Standard View (renderer.ts; the Close View shows it as its card): a stone block with an anvil on it and a
// hooded hearth behind, the coals lit past the unlock and dark before. Pure drawing, nothing kept.
export function drawForgeTable(ctx, o, s, now, lit, still = false) {
  const V = FORGE_TABLE.view, x = o.x * s, y = o.y * s; ctx.save(); try {
    ctx.fillStyle = '#00000055'; ctx.beginPath(); ctx.ellipse(x + s * .5, y + s * .86, s * .44, s * .12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = V.stone; ctx.fillRect(x + s * .12, y + s * .42, s * .76, s * .42); ctx.fillStyle = V.top; ctx.fillRect(x + s * .1, y + s * .36, s * .8, s * .1);
    const glow = lit ? (still ? 1 : .8 + .2 * Math.sin(now / 260)) : 0;
    ctx.fillStyle = lit ? V.coal : V.coalCold; ctx.globalAlpha = lit ? .6 + .4 * glow : 1; ctx.fillRect(x + s * .2, y + s * .5, s * .22, s * .14); ctx.globalAlpha = 1;
    if (lit) { ctx.globalAlpha = .25 * glow; ctx.fillStyle = V.glow; ctx.beginPath(); ctx.arc(x + s * .31, y + s * .55, s * .3, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = lit ? V.ironLit : V.iron; ctx.beginPath(); ctx.moveTo(x + s * .48, y + s * .2); ctx.lineTo(x + s * .9, y + s * .2); ctx.lineTo(x + s * .84, y + s * .3); ctx.lineTo(x + s * .74, y + s * .3); ctx.lineTo(x + s * .72, y + s * .38); ctx.lineTo(x + s * .6, y + s * .38); ctx.lineTo(x + s * .58, y + s * .3); ctx.lineTo(x + s * .42, y + s * .27); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1a1614'; ctx.lineWidth = Math.max(1, s * .03); ctx.strokeRect(x + s * .12, y + s * .42, s * .76, s * .42);
  } finally { ctx.restore(); }
}
