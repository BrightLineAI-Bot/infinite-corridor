// The Elderthorn (Tim, 2027-01-01: "a tree monster... an ancient thing... he can do a root teleport... brambles of roots... trees that
// explode... fruit that cluster-bomb toward you... a swarm of insects round him... a root whip... root tangles that chase you and turn at
// right angles... he can make them explode... a root enclosure... changing seasons"): a towering walking tree of bark, root and rot. An
// original design (world-beast id `elderthorn`; the player reads only ELDER_NAME, one field: Tim may rename it there and every line below
// follows). No antlers, no skull, no crows, no mask, nothing borrowed from any franchise.
//
// Its look (elderthorn-render.ts draws it; ELDER_ART its colours):
// - one trunk-body, taller than a house, leaning forward a little: bark ridged in long cords, split down the chest into a HOLLOW HEARTWOOD
//   that glows with sap-light (amber going green at its heart), veined with the light where the bark is thin;
// - two root-legs that stand on splayed root-toes gripping the earth, and two LONG ROOT-FINGERED ARMS hanging nearly to the ground, the
//   fingers a tangle of roots that drag and dig;
// - a low head grown into the trunk's top: a heavy burl split by one deep seam of a mouth, two small sap-light eyes sunk in the bark;
// - a CROWN of branches over it all, wider than its shoulders: half dead (grey-black, bare and twisted), half living (moss and leaf), the
//   leaves tinted by the season it calls;
// - shelf fungus and rot in the bark's shadow, moss on the lit side. Its body withers (grey, cracked, crumbling) and regrows.
//
// Its fight (elderthorn-moves.ts): it walks slowly and far; it closes the distance by Root Passage (its body stays where it stood as a
// withering husk, a decoy that does no harm, while it grows out of the ground near her or at her flank). Bramble Rush sends lanes of
// erupting roots out toward her; the Grove of Ruin grows trees round her that burst, and fruit that fly off and burst into bomblets that
// home on her; the Swarm wraps it in seed-husk locusts for a few seconds (close is death, range is free); the Root Whip sweeps and lashes;
// Tangle Roots grow along the ground after her (right-angled or curving), stop, and stand as barriers until they wither or it detonates
// them (from the tip, from the base, or from the middle both ways: whichever traps her best); the Root Cage rings her with roots she can
// escape through before it closes, then tendrils cross the inside, and it can detonate the cage; the Turn of Seasons turns the whole field
// to winter (slows, frost), summer (heat that burns), autumn (gusts that push, falling leaves) or spring (trees erupt, some bearing a
// glowing fruit it walks to and eats to heal; strike the fruit first to deny it). Every blow is marked first (beast-tells.ts, its own
// BEAST_TELL_KINDS row); a tell never changes timing; damage is always a share of its own blow (e.damage).
//
// Where: the world-beast pool from POOL version 6 (world-beasts.ts POOL_JOIN: a journey's sections on an older version claim exactly as
// before), ring `minDepth` out, Aperture tier ELDER_APERTURE; only in and beside wooded country (ELDER_POOL: the Deepwood, the jungles,
// the Amberwood, the Karst Jungle and the Petrified Wood). It goes home to the deep woods, walking.
//
// This module is data: its world-beast row (ELDER_PROFILE), pool ground (ELDER_POOL), numbers (ELDER), moves (ELDER_ATTACKS, spread into
// monster-pack.ts ATTACK_MODULES), weights, seasons (ELDER_SEASONS), art sizes and colours (ELDER_VIEW, ELDER_ART) and words. The runtime
// is elderthorn-moves.ts, the game hooks elderthorn-hooks.ts, the Standard View art elderthorn-render.ts (Close View shows the same
// drawing on its card) and its capture scene capture-scene-elderthorn.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1574-17ef36c1b9c5";

export const ELDER_ID = "elderthorn"; // its world-beast id (WORLD_BEASTS key), its pack kind: stable forever (saves hold it)
export const ELDER_KIND = ELDER_ID;
export const ELDER_NAME = "The Elderthorn"; // its one display name (Tim may rename it: every line below reads it)
export const isElderthorn = (e) => e?.kind === ELDER_KIND;
const mid = () => ELDER_NAME.replace(/^The /, "the "); // the name inside a sentence

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.elderthorn)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched). Its vitals are a world beast's
// (beastProfileVitals: the Wayfarer-only tuning below ring 100 phased into the region's by 150, and Beast Torment): a mid-to-late world
// beast, between the Lightning Giant (72 / 32 / .24, Aperture 5) and the Joka (80 / 36 / .24, Aperture 7), at the Joka's tier.
export const ELDER_PROFILE = Object.freeze({
  kind: ELDER_KIND, get name() { return ELDER_NAME; }, chance: 0, minDepth: 8, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 76, hpPerLevel: 34, damageShare: .23, speed: .75, attackGap: .3, staggerResistance: 1, rewardMarks: 215, rewardPerLevel: 21,
  home: "forest", retreatMoves: "walk",
  get flee() { return `${ELDER_NAME} draws its roots up out of the earth and walks away toward the deep woods, the ground closing behind each step.`; },
  get homeLine() { return `Deep in the woods ${mid()} stands still, and stands, until you cannot say which of the trees it was.`; },
  get arrive() { return `The trees here lean away from one tree that was not here yesterday. Its crown is half dead and half in leaf, and there is a light in its hollow heart. ${ELDER_NAME} is here, and it has seen you.`; },
  get slain() { return `${ELDER_NAME} groans like a forest in a gale and goes down, and the light in its heartwood sinks into the roots and is gone.`; },
  get gone() { return `${ELDER_NAME} has had enough of you. It sinks into its own roots; somewhere else in the woods, a tree stands up.`; },
});
export const ELDER_APERTURE = 7; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the Joka's and the Sidelong's

// ---------------------------------------------------------------- its home ground (world-beasts.ts POOL_JOIN, POOL version 6)
// A section of one of the landscape regions `regions` at version `regionVersion` (the wooded ones: the Deepwood, the Jungle, the
// Amberwood, the Karst Jungle, the Petrified Wood). `version` names its pool roll's stream. It is met only there and within the pool
// row's `reach` of it (its `elsewhere` weight is 0): a tree walks where trees are.
export const ELDER_POOL = Object.freeze({ version: 1, biomes: Object.freeze([]), regions: Object.freeze(["forest", "jungle", "amber", "karst", "petrified"]), regionVersion: 37 });

// ---------------------------------------------------------------- the numbers (every one here, for tuning after a phone try)
// Shares are of the move's own damage (its ELDER_ATTACKS `damage` × e.damage, the shared world-beast calibration); seconds and tiles.
export const ELDER = Object.freeze({
  version: 1,
  radius: 1.2, // its body radius for blows (tiles)
  // walking: tiles a second, radians a second it turns, the distance it closes to, how far it sees, the inset from the section's edge; a
  // stride (presentation); `swarm`: its pace while the swarm is round it (it holds its ground: "get off me")
  walk: Object.freeze({ speed: .85, turn: 1.1, standoff: 2.6, sight: 14, inset: 2, stride: 1.4, swarm: .45 }),
  first: 1.4, // s before its first move once roused
  gap: .9, // s between one move and the next
  far: 7, // beyond this many tiles Root Passage is weighted `farWeight` × (it closes the distance by passing through the ground)
  farWeight: 4,
  // 1. Root Passage. Wind-up: its roots sink. Then its body stays where it stood as a HUSK (a withered tree that does no harm: a decoy),
  // withering for `husk` s; it travels `under` s below ground (untargetable), and grows up at the new spot over `rise` s. The spot is
  // `near` tiles from her (hashed: beside her, or at her flank, `flank` of the time, square to the line it came along), on open ground;
  // the spot is marked (a heavy circle `r` round) the whole way, and the roots erupt there as it rises (a blow within `r`).
  passage: Object.freeze({ husk: 3.4, under: .7, rise: .55, near: Object.freeze([1.3, 2]), flank: .5, r: 2.3, tries: 8 }),
  // 2. Bramble Rush: `lanes` lanes fanned `fan` radians apart, aimed at her, each `len` tiles long and `half` either side; the eruption
  // runs out from its feet at `speed` tiles a second (a blow where the front passes her); the brambles stand `stay` s after, harmless.
  bramble: Object.freeze({ lanes: 3, fan: .34, len: 10, half: .55, from: 1, speed: 11, stay: .8, track: .6 }),
  // 3. Grove of Ruin: `trees` trees sprout round her, `ring` tiles out at hashed bearings, growing for `grow` s and standing `fuse` s;
  // each then bursts (a blow within `r`), but `fruiting` of them throw `fruits` fruit instead, each flying `throw` tiles out (hashed
  // bearings, `spread` apart, never straight at her) in `flight` s and bursting where it lands (a blow within `fruitR`), and each burst
  // throws `seeds` bomblets that home on her at `seedSpeed` tiles a second (turning `seedTurn` radians a second) for at most `seedLife`
  // s and pop within `seedR` of her (a blow), or where they are when their life ends. Every landing is marked as it is known: each tree's
  // burst and each fruit's landing from the moment the tree stands grown; each bomblet's pop circle rides with it.
  grove: Object.freeze({ trees: 5, ring: Object.freeze([2.2, 5.2]), grow: 1, fuse: 2.2, r: 1.5, fruiting: 2, fruits: 2, throw: Object.freeze([2.4, 4.2]), spread: 2.1, flight: .75, fruitR: .95,
    seeds: 3, seedSpeed: 4.2, seedTurn: 2.6, seedLife: 1.7, seedR: .55, seedLaunch: .35 }),
  // 4. The Swarm (get-off-me): seed-husk locusts pour out of its bark and wheel round it for `time` s (5 to 10: Tim), a cloud `r` tiles
  // round its body; one close inside it takes `share` of the move's blow every `tick` s. It never shields it: ranged blows land as ever.
  swarm: Object.freeze({ time: 7, r: 3.3, tick: .4, share: .26, motes: 28 }),
  // 5. Root Whip: its arm unspools into a whip. A sweep round the arc (`arc` radians, `reach` tiles, from `inner`) in `sweep` s, aimed at
  // her; then the lash down a lane at her (`len` tiles, `half` either side), marked `lead` s before it cracks (it re-aims as the sweep ends).
  whip: Object.freeze({ arc: 2.6, reach: 5.2, inner: .8, sweep: .4, len: 7.5, half: .5, lead: .5, track: .6 }),
  // 6. Tangle Roots: `count` tangles, all at once or one every `every` s (hashed: `together` of the time at once). Each grows from its
  // feet along the ground at `speed` tiles a second toward her for at most `chase` s: a RIGHT-ANGLED one runs along one axis and turns
  // square onto the other when she is more than `square` tiles off its line (at least `run` tiles between turns); a CURVING one turns
  // toward her at `turn` radians a second. Its head strikes within `r` of her (a blow: the tangle stops). Stopped, it stands as a BARRIER
  // to her movement (`thick` tiles either side of its line) for `stand` s, then withers over `wither` s; `instant` of them wither at once
  // instead. A tangle keeps `points` points, one every `step` tiles.
  tangle: Object.freeze({ count: 3, together: .5, every: .6, speed: 3.9, chase: 3.1, square: .6, run: 1.2, turn: 2.2, r: .6, thick: .32, stand: 6.5, wither: 1.2, instant: .25, points: 24, step: .55 }),
  // 7. Detonation: standing roots (a tangle or the cage) blow up along their line, one blast every `every` tiles `r` round, the front
  // running at `speed` tiles a second from where it starts (after `lead` s): the TIP toward its base, the BASE outward, or the MIDDLE both
  // ways. It starts at the end nearest her when she is by an end (`ends` of the line at either end), else in the middle, so the blast
  // reaches her first and closes the line behind. Each blast is marked from the start with its own lead. One hit a detonation.
  blast: Object.freeze({ every: 1.1, r: 1, speed: 6.5, lead: .65, ends: .34, cageR: 1.05, cageBlasts: 12 }),
  // 8. Root Cage: a ring of roots `r` round her (from `r0` to `r`: its wall), following her for `track` of the wind-up, then holding;
  // it closes `close` s after the wind-up (marked all the while: run out through the gap before it shuts). Shut with her inside `r0`:
  // `tendrils` tendrils shoot across the inside, marked `lead` s, each a capsule `half` wide through a point near her (a blow each, at most
  // `hits`). Shut, it stands as a barrier for `stand` s (in or out, she stays on her side), then withers over `wither` s.
  cage: Object.freeze({ r: 3.6, r0: 3, track: .55, close: 1.1, tendrils: 4, lead: .6, half: .42, hits: 2, stand: 5, wither: 1.2, posts: 14 }),
  // 9. Turn of Seasons (ELDER_SEASONS): one season over the whole field for `time` s, never the same twice running; `cool` s before the
  // next may begin (its ELDER_ATTACKS cooldown).
  season: Object.freeze({ time: 13 }),
  // Its pools (bounded, made once on the creature, e.etFx): tells, grove trees, fruit in flight, bomblets, tangles, the cage, blasts queued,
  // spring trees, frost patches, bursts.
  caps: Object.freeze({ marks: BEAST_TELL_KINDS.elderthorn.cap, trees: 5, fruit: 6, seeds: 12, tangles: 3, blasts: 16, bloom: 4, frost: 6, bursts: 14 }),
  get text() { return ELDER_TEXT; },
});
// The Turn of Seasons (Tim: "he gets things cold, or makes the realm swelteringly hot, or just a gust of wind... the season where trees
// just erupt... he can heal himself during the springtime... the trees will have a fruit, and he can walk over and eat the fruit").
// Each row's numbers are its own; shares are of the Turn of Seasons' blow.
//   winter: the cold slows her to `slow` of her pace (refreshed every `tick` s), and `frost` patches `r` round frost the ground at hashed
//     spots, slowing her to `frostSlow` on them (a harmless status: marked pale violet).
//   summer: sweltering heat: every `every` s a burn (the game's burning: ignite) of `burn` s at `share` of the blow a second; in the shade
//     of its own crown (within `shade` tiles of its body) she is spared (risky: it is close).
//   autumn: gusts: every `every` s a gust from a hashed bearing pushes her `push` tiles (marked `lead` s before: pale force waves); leaves fall.
//   spring: `trees` trees erupt across the field (each marked `lead` s, a blow within `r`): the bare ones round her, the `fruiting` ones
//     (each bearing a glowing fruit) round it, `fruitNear` tiles out, so it need not walk far and she must come in close to break them; it
//     walks to the nearest fruit and eats it (`eat` s) to heal `heal` of its maximum health; she can break a fruit first with a blow in
//     `reach` tiles of it (a melee swing: elderthorn-hooks.ts elderthornSwing). Fruit not eaten wither with the season.
export const ELDER_SEASONS = Object.freeze({
  order: Object.freeze(["winter", "summer", "autumn", "spring"]),
  winter: Object.freeze({ slow: .72, tick: .5, frost: 6, r: 1.25, frostSlow: .45, near: Object.freeze([1.5, 7]) }),
  summer: Object.freeze({ every: 2.5, burn: 2, share: .06, shade: 2.6 }),
  autumn: Object.freeze({ every: 2.4, push: 1.7, lead: .8, half: .7, leaves: 40 }),
  spring: Object.freeze({ trees: 4, lead: 1.1, r: 1.25, share: .7, fruiting: 2, eat: 1.3, heal: .05, reach: 1.4, near: Object.freeze([2.5, 7.5]), fruitNear: Object.freeze([2.2, 4]), walk: 1.15 }),
});
export const ELDER_TEXT = Object.freeze({
  get passage() { return `${ELDER_NAME} sinks into its own roots, and the tree it leaves behind begins to wither.`; },
  get swarm() { return `${ELDER_NAME}'s bark splits and a storm of seed-husk locusts pours out of it. Get back!`; },
  get cage() { return "Roots are rising in a ring round you: get out before it closes!"; },
  caged: "The roots close over you, and something moves inside them.",
  get detonate() { return `${ELDER_NAME} clenches its fist, and its roots begin to glow.`; },
  winter: "The air turns bitter. Frost creeps out across the ground: winter.",
  summer: "The air goes thick and sweltering. The heat burns: summer.",
  autumn: "The wind rises, and the leaves come down: autumn.",
  spring: "The ground heaves and trees burst up across the field: spring. Some bear a glowing fruit.",
  get ate() { return `${ELDER_NAME} eats a glowing fruit, and its wounds close.`; },
  broke: "You break the glowing fruit before it can be eaten.",
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (the shared world-beast calibration): the big hits are the Root Passage's eruption and the Root Whip's lash
// (two or three take a strong build); the brambles, the grove's bursts, the whip's sweep and the cage's tendrils are heavy; the fruit,
// the bomblets, the swarm's stings, the tangles' heads, the blasts and the seasons chip. Wind-ups are the base ones (the world-beast
// pacing stretches them: monster-pack.ts packWindupScale); a tree is slow to begin and hard to stop.
export const ELDER_ATTACKS = Object.freeze({
  etPassage: { id: "etPassage", name: "Root Passage", range: [0, 30], cooldown: 9, windup: .8, active: .1, recover: .8, damage: 1.25, big: true, tags: ["teleport", "ground"], text: "It sinks into its own roots and leaves its body behind as a withering husk; it grows out of the ground beside you or at your flank, and the roots erupt where it rises. Watch for the growing ring, not the husk." },
  etBramble: { id: "etBramble", name: "Bramble Rush", range: [2, 11], cooldown: 7, windup: .9, active: 1.2, recover: .7, damage: .85, tags: ["ground"], text: "It drives its root-fingers into the earth and lanes of brambles erupt out toward you. Step out of the marked lanes, or roll through the gap between them." },
  etGrove: { id: "etGrove", name: "Grove of Ruin", range: [0, 10], cooldown: 14, windup: 1, active: 5, recover: .8, damage: .9, tags: ["ground", "ranged"], text: "Trees grow up round you and burst; some throw their fruit instead, and each fruit bursts into bomblets that home on you. Every landing is marked; keep moving and roll the bomblets." },
  etSwarm: { id: "etSwarm", name: "Swarm", range: [0, 5], cooldown: 18, windup: .8, active: .4, recover: .4, damage: .8, tags: ["aura"], text: "Its bark splits and a cloud of seed-husk locusts wheels round it for a few seconds. Close in, they strip you; back off and strike from range." },
  etWhip: { id: "etWhip", name: "Root Whip", range: [0, 5.8], cooldown: 6, windup: .75, active: 1.2, recover: .7, damage: 1.3, big: true, tags: ["melee"], text: "Its arm unspools into a long root whip: a sweep round the marked arc, then a lash straight down the marked lane. Roll the sweep, then step off the lane." },
  etTangle: { id: "etTangle", name: "Tangle Roots", range: [2, 14], cooldown: 9, windup: .8, active: 3.5, recover: .6, damage: .6, tags: ["ground", "chase"], text: "Roots shoot out along the ground after you, turning square or curving as you move, then stop and stand as walls. Keep ahead of their heads and mind the walls they leave." },
  etDetonate: { id: "etDetonate", name: "Detonation", range: [0, 30], cooldown: 7, windup: .6, active: 2.4, recover: .6, damage: .7, tags: ["ground"], text: "Its standing roots glow and blow up along their line, starting where it will catch you best. Each blast is marked; get off the line." },
  etCage: { id: "etCage", name: "Root Cage", range: [0, 9], cooldown: 15, windup: .9, active: 2, recover: .7, damage: .75, tags: ["ground", "trap"], text: "Roots rise in a ring round you: run out through the gap before it closes. Shut inside, tendrils shoot across the cage; then it can blow the cage apart." },
  etSeason: { id: "etSeason", name: "Turn of Seasons", range: [0, 30], cooldown: 24, windup: 1.2, active: .3, recover: .6, damage: .7, tags: ["field"], text: "It lifts its crown and turns the season: winter slows you and frosts the ground, summer burns, autumn's gusts push you, and in spring trees erupt and it eats their glowing fruit to heal. Break the fruit first." },
});
export const ELDER_MOVES = Object.freeze(Object.keys(ELDER_ATTACKS));
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random). Detonation only when roots stand to blow.
export const ELDER_WEIGHTS = Object.freeze({ etPassage: 2, etBramble: 3, etGrove: 2, etSwarm: 2, etWhip: 3, etTangle: 3, etDetonate: 4, etCage: 2, etSeason: 2 });

// ---------------------------------------------------------------- its art's sizes and colours (elderthorn-render.ts)
// `height` tiles tall standing; drawn at `lift` of the tile per tile up; `crown` its crown's spread (tiles either side); `arm` its arm's reach.
export const ELDER_VIEW = Object.freeze({ height: 5.6, lift: .78, crown: 2.3, arm: 2.2, scale: 1 });
// An original palette: hue-shifted bark (warm umber lights, violet-black shadows), moss, rot and shelf fungus, dead grey wood, sap-light
// (amber to green at its heart), the seasons' leaves; the withered husk's ash-grey.
export const ELDER_ART = Object.freeze({
  ink: "#0c0a10",
  bark: Object.freeze(["#a07a52", "#7a5a3c", "#573f2e", "#3a2b26", "#241b22", "#15101a"]), // lit (warm) to deep shadow (violet)
  moss: "#5d7a3a", mossLit: "#86a24a", rot: "#3b2a3e", fungus: "#c9a36a", fungusShade: "#7d5d3c",
  dead: Object.freeze(["#8d8a86", "#5e5a5a", "#3a3740", "#201e26"]),
  leaf: Object.freeze(["#4f7a34", "#6e9a3e", "#2f4f2a"]),
  sap: "#ffd27a", sapHot: "#fff3c4", sapGreen: "#c8f06a", sapDeep: "#e28a2a",
  husk: Object.freeze(["#8a8580", "#615c5a", "#423e42", "#2a2730"]),
  soil: "#3a2c22", soilLit: "#6a5238",
  seasons: Object.freeze({
    winter: Object.freeze({ leaf: "#dfe9f2", leaf2: "#a9c2d8", tint: "rgba(196,220,245,.16)", frost: "rgba(230,242,255,.55)" }),
    summer: Object.freeze({ leaf: "#c9a33a", leaf2: "#8f7a2a", tint: "rgba(255,170,60,.12)", haze: "rgba(255,200,120,.10)" }),
    autumn: Object.freeze({ leaf: "#d2602a", leaf2: "#a83a22", tint: "rgba(210,120,60,.10)", fall: "#e0833a" }),
    spring: Object.freeze({ leaf: "#8fd06a", leaf2: "#f2c8d8", tint: "rgba(170,230,150,.10)", bloom: "#f6d6e4" }),
  }),
  fruit: "#ffe27a", fruitCore: "#fffbe0", locust: "#c9b27a", locustDark: "#4a3a26", ember: "#ffb45a",
});

// ---------------------------------------------------------------- its lore (bestiary-lore.ts BESTIARY_LORE.elderthorn: three tiers)
export const ELDER_LORE = Object.freeze({
  get met() { return `Woodcutters leave one tree in every stand uncut, and will not say why. They say ${mid()} was the first tree that ever stood, and that it has been walking ever since, looking for the ground it grew in.`; },
  deeper: "Its husks are only husks: watch the ground, not the tree that withers. Its roots stand as walls, and it can blow them; its swarm is only close; and in its spring, break the glowing fruit before it eats.",
  deepest: "The light in its heart is sap that never set. Some say that if it ever finds its ground it will stand still at last, and the woods round it will be the first woods again.",
});
