// The Errata (2026-12-28; the boss catalogue's W3, approved by Tim: "finish the bosses and make all those echoes and all their stuff
// available once they're defeated"): a storm of torn pages from the Corridor's own unread books that folds itself into hands, blades, a
// face and walls; somewhere inside it drifts the one true page, gilt at the edge. An original design: no borrowed names, art or levels.
//
// The twist: only the True Page takes the whole of a blow (ERRATA.taken.page). The creature IS the True Page (its position, its health,
// what Target lock and every homing shot follow); the swarm hangs round it, the mass between it and her, so a blow that only reaches
// the swarm (her weapon's reach, errata-hooks.ts errataReach, short of the page) deals ERRATA.taken.swarm and scatters cards, putting off
// its next shape (`scatter`). Her Target lock on it counts as reaching it (a precise build). While it burns (the game's own burning,
// e.glyphBurn) the swarm takes `taken.fire` times as much and its Scribbles shrink.
//
// Its moves are shapes the swarm folds into (ERRATA_ATTACKS): the Open Hand (a marked cone, slapped), Paper Blades (three blades sweeping
// marked lanes, each cut a Papercut bleed), the Reading Face (a gaze cone: caught at the end of its wind-up she is Marked, and its next
// blow lands half again as hard; dodge or break its sight), the Folio Wall (a ring of stacked pages round her with one gap; two seconds
// later it collapses inward: the big hit). At two thirds and one third of its health it Rewrites: it swirls, the True Page moves, and
// the pages it shed are reclaimed, healing it unless she strikes the True Page within the swirl. At half, Marginalia: half its pages
// split into three Scribbles that write lines of ink on the ground.
// The second wave (Tim, 2026-12-28: "The errata is good." plus four more): the Page Whirlwind (a spinning disc of pages round the mass,
// cutting inside its marked ring), the Kindled Leaves (five pages fanned, kindled and thrown one by one, each bursting where its marked
// landing is), Paste (a page flung down a marked lane; caught, it is pasted on her and she cannot strike until it peels, by itself or
// faster with every dodge: errata-hooks.ts errataPasteBlocks, one line in game.ts cursed) and the Page Blade (the whole storm as one
// great blade, swung once through a marked arc: distinct from the Paper Blades' lanes). None is a big hit; the Folio Wall stays the
// heaviest blow, so Marked + Folio Wall is no worse.
//
// Where: the world-beast pool from POOL version 4 (world-beasts.ts POOL_JOIN), ring `minDepth` out, Aperture tier ERRATA_APERTURE:
// everywhere, and most on the ground the Wayfarer has read (ERRATA_POOL: an Overland Castle's keep country, a hamlet, a
// Pentagon's footprint). It never retreats on foot: it scatters
// and is gone (home "keeps", the old keeps' margins).
//
// This module is data: its numbers (ERRATA), shapes' sizes (ERRATA_SWARM), moves (ERRATA_ATTACKS, spread into monster-pack.ts
// ATTACK_MODULES for their names, text and tags), world-beast row (ERRATA_PROFILE), pool joining (ERRATA_POOL), its material
// (boss-skins.ts BOSS_MATERIALS.giltLeaf), its journal page (ERRATA_PAGE) and its Echo, Erratum (ERRATUM, ERRATUM_ECHO). The swarm is
// page-swarm.ts (the reusable morph-target swarm), the runtime errata-moves.ts, the game hooks errata-hooks.ts, the art errata-render.ts
// and close-view-beast-errata.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1565-012cb274a256";

export const ERRATA_KIND = "errata";
export const ERRATA_ID = "errata"; // its world-beast id (WORLD_BEASTS key), its pack kind and its Echo's id
export const ERRATA_NAME = "The Errata";
export const isErrata = (e) => e?.kind === ERRATA_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.errata)
// `chance` 0: it adds nothing to a section's claim total. Its vitals are a world boss's (beastProfileVitals, the regional ramp and Beast
// Torment as for every world beast; below ring 100 tuned to the Wayfarer alone); `hitsToKill` counts blows on the True Page. Its blows
// are the shared beast calibration times each move's `damage` (ERRATA_ATTACKS).
export const ERRATA_PROFILE = Object.freeze({
  kind: ERRATA_KIND, name: ERRATA_NAME, chance: 0, minDepth: 12, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 52, hpPerLevel: 23, damageShare: .2, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 235, rewardPerLevel: 23,
  home: "keeps", retreatMoves: "through",
  flee: "The Errata comes apart. Its pages go up all at once like startled birds and scatter on a wind you cannot feel, and the gilt page among them is gone before you can see which way.",
  homeLine: "In the margins of the old keeps, loose pages settle in the corners of empty rooms, face down, and wait to be read.",
  arrive: "Pages are blowing across the ground here, against the wind: torn leaves of books you have read, and some you have not. They gather. They lift. Somewhere in the storm of paper one page is gilt at the edge. The Errata is here.",
  slain: "The gilt page tears along its fold. Every other page in the storm forgets what it was and falls, slowly, all at once, and the ground is white with paper, every leaf of it blank.",
  gone: "The Errata has read enough of you. Its pages riffle like a book closing and scatter on the wind; somewhere a margin fills with a note in your hand.",
});
export const ERRATA_APERTURE = 8; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the catalogue's tier 8

// ---------------------------------------------------------------- its home ground (world-beasts.ts POOL_JOIN, POOL version 4: it roams wherever a world beast can be met, and is met most on and near this ground (its `home` and `elsewhere` weights are there))
// `version` names its pool roll's stream. Its ground: a section within `near.keep`
// sections of an Overland Castle (landscape.ts castleSection; its own section is the "castle" biome, `biomes`), within `near.hamlet` of a
// hamlet (settlements.ts hamletSection; 0, its own section: hamlets stand on most 2x2 blocks, so one section out would be nearly every
// section, 2026-12-28), or inside a Pentagon's footprint (pentagon.ts pentagonCentre and pentagonAt).
export const ERRATA_POOL = Object.freeze({ version: 1, biomes: Object.freeze(["castle"]), regions: Object.freeze([]), regionVersion: 11,
  near: Object.freeze({ keep: 1, hamlet: 0 }), pentagon: true });

// ---------------------------------------------------------------- the numbers
export const ERRATA = Object.freeze({
  version: 1,
  radius: 1.8, // its body radius for blows (tiles round the True Page): a blow anywhere in the mass connects
  hover: 1.2, // the mass's centre, tiles up
  // flight: tiles a second (the mass), the standoff it keeps from her (it backs off as she closes, slower than she walks), how far it
  // sees, the inset from the section's edge it keeps, and the section's size when the world does not say
  fly: Object.freeze({ speed: 1.7, fast: 3.2, standoff: 2.4, sight: 14, inset: 2, size: 32 }),
  // the True Page: how far it hangs from the mass's centre (on the far side from her, the mass between), how fast it slides there, and
  // the reach it takes to strike it: her weapon's reach (errata-hooks.ts) plus `pad`, never less than `reach`
  page: Object.freeze({ drift: 1.1, slide: 1.6, reach: 1.5, pad: .35 }),
  // the share of a blow it takes: on the True Page; only the swarm; times `fire` on the swarm while it burns (e.glyphBurn)
  taken: Object.freeze({ page: 1, swarm: .15, fire: 1.5 }),
  // a blow on the swarm scatters it: its next shape waits `per` s more, at most `max` s a wait
  scatter: Object.freeze({ per: .3, max: 1 }),
  first: 1.6, // s before its first move once roused
  gap: 1.1, // s it waits between one move's end and the next
  // Open Hand: a cone from the mass toward her (tracked for `track` of the wind-up), `length` long, `half` radians either side
  hand: Object.freeze({ length: 4.6, half: .5, track: .5, pad: .15 }),
  // Paper Blades: `blades` lanes from the mass, the middle at her (tracked for `track`), `spread` radians apart, `length` long, `half`
  // wide; each blade (`blade` tiles of pages) runs the lane through the active phase; each cut a Papercut: `bleed` of its unit a second
  // for `bleedFor` s (the game's poison tick)
  blades: Object.freeze({ blades: 3, spread: .42, length: 8, half: .45, blade: 2, track: .6, pad: .1, bleed: .1, bleedFor: 4 }),
  // The Reading Face: a gaze cone from the face, `length` long, `half` radians either side, tracked for `track` of the wind-up; caught in
  // it at the wind-up's end (in its sight, not dodging) she is Marked: its next blow lands `mark` times as hard (for `markFor` s at most)
  // `toView`: the face's turn from her toward the Standard View's eye (south), so it reads as a face from above (presentation only)
  face: Object.freeze({ length: 10, half: .32, track: .75, mark: 1.5, markFor: 12, height: 2.2, toView: .8,
    features: Object.freeze([Object.freeze([.55, .45]), Object.freeze([-.55, .45]), Object.freeze([-.4, -.78]), Object.freeze([0, -.7]), Object.freeze([.4, -.78])]) }), // `features`: [across, up] of its eyes and mouth (the Kindled Leaves' cards, lit)
  // Folio Wall: a ring of pages `radius` tiles round her (where she stood at the wind-up's start), `gap` radians either side of its gap
  // (turned from the mass's side by a hashed one of `gapTurns`); it stands through the active phase (`stand` s) and collapses inward in
  // the first `collapse` s of its recovery; inside it then: the big hit. Crossing the wall elsewhere cuts (`cut` of the blow, once every
  // `cutEvery` s)
  wall: Object.freeze({ radius: 3, band: .45 /* its stack's width on the ground (its tell) */, gap: .32, gapTurns: Object.freeze([2.4, -2.4, 3.14, 1.9, -1.9]), stand: 2, collapse: .35, cut: .25, cutEvery: .5, pad: .15 }),
  // Rewrite, at each of `at` (shares of its health): it swirls `swirl` s (no move), the True Page moves to the mass's other side, and its
  // shed pages are reclaimed: it heals `heal` of its health at the end unless she strikes the True Page during the swirl
  rewrite: Object.freeze({ at: Object.freeze([.66, .33]), swirl: 3, heal: .05 }),
  // Marginalia (from `at` of its health): `scribbles` Scribble swarms (each `cards` pages) wander `ring` tiles round her at `speed` tiles a
  // second; each lays a line of ink `length` long every `every` s (wet for `wet` s first: harmless, drawn thin), which lasts `life` s
  // (`burnLife` of it while the Errata burns); standing on ink (within `half` of a line) she takes the ink's chip once every `tick` s
  marginalia: Object.freeze({ at: .5, scribbles: 3, cards: 20, ring: Object.freeze([2, 4.5]), speed: 2.2, every: 1.3, length: 2.2, wet: .62 /* .5 before the world-beast tell floor (beast-tells.ts, 2026-12-31): wet ink is the tell */, life: 4, burnLife: .5, half: .3, tick: .6 }),
  // shed pages: as it is hurt, up to `max` of its main pages fall to the ground (its health lost since the last Rewrite, `per` of its
  // health a page's worth); a Rewrite reclaims them
  shed: Object.freeze({ max: 30, span: .33 }),
  // ---- the second wave of shapes (Tim, 2026-12-28: "The errata is good." plus four more) ----
  // Page Whirlwind: the swarm spins into a flat disc round the mass, from `inner` out to `radius` tiles, `spin` radians a second at the rim
  // (`windSpin` in the wind-up, drawn tight at `windShare` of its size); while it spins she is cut once every `tick` s inside it (at most
  // `hits` cuts a whirl), each the move's share. Step out of the disc (the ring marked on the ground) before it opens.
  whirl: Object.freeze({ inner: .8, radius: 3.4, windShare: .4, spin: 6.5, windSpin: 3, tick: .5, hits: 3, rise: Object.freeze([.25, 1.2]), pad: .1, open: .2, arms: 4, curl: 2.4 }), // `arms`: its pages run in that many spiral arms, `curl` radians of turn from the eye to the rim
  // Kindled Leaves: `count` pages fold at the corner and kindle at the edge in a fan over the mass (`fan` radians, `fanR` tiles out); each is
  // thrown in turn (`stagger` s apart) on an arc `arc` tiles high, `flight` s in the air, to a landing marked on the ground; there it bursts
  // `blast` tiles round. The first lands where she stands (tracked for `track` of the wind-up), the rest round it, `ring` tiles out, a
  // hashed turn apart; she is hurt by at most `maxHits` bursts a throw. `cards`: the pool's cards it throws (every third: Close View's).
  leaves: Object.freeze({ count: 5, ring: Object.freeze([1.8, 2.5]), blast: .95, flight: .55, stagger: .15, arc: 1.8, track: .7, maxHits: 2, fan: 1.6, fanR: 1.1, fanZ: 1.9, cards: Object.freeze([15, 18, 21, 24, 27]) }),
  // Paste: one page, held up over the mass, is flung down a marked lane at her (tracked for `track` of the wind-up), `speed` tiles a
  // second, `length` long, `half` wide. Caught by it (not dodging) a page is pasted onto her: for `last` s she cannot strike (no swing,
  // shot or spell: errata-hooks.ts errataPasteBlocks, one line in game.ts cursed), though she can still walk and dodge; it peels by
  // itself, and every dodge she starts peels `peel` s of it off. `cards`: the cards pasted round her (every third: Close View's), `chest`
  // their height (tiles), `wrap` their distance from her middle; `nag`: s between reminders when she tries to strike.
  paste: Object.freeze({ length: 10, half: .45, speed: 15, track: .65, last: 4, peel: 1, cards: Object.freeze([3, 6, 9, 12]), chest: .62, wrap: .22, nag: 2.5, pad: .1 }),
  // Page Blade: the whole swarm forms one great blade, its hilt at the mass, `inner` to `length` tiles out, `width` across at the hilt
  // (tapering to the tip), `height` tiles up; it draws back `back` radians in the wind-up, aimed at her for `track` of it, then swings
  // through `span` radians (centred on her, a hashed side first) in the active phase. A single cut: she is struck if the blade passes her
  // between `inner` and `length` (+`pad`); inside the hilt, under the mass, it passes over her. Distinct from the Paper Blades' lanes.
  great: Object.freeze({ inner: 1.1, length: 6.4, width: 1.3, height: .95, back: .4, span: 2.7, track: .6, pad: .25, trail: .8 }), // `trail`: radians of swept air drawn behind the blade
  // its fall (Tim, 2026-12-29: what is left of a slain one must not linger): its pages fall to the ground as it dies, lie there `after` s,
  // then fade out over `fade` s (errata-moves.ts errataFrame's death branch, run by monster-pack.ts packDeathFrame; e.errFade, saved)
  fallen: Object.freeze({ after: 1.5, fade: 2 }),
  text: Object.freeze({
    hand: "The pages fold into a great open hand!",
    marked: "The Reading Face has read you. You are Marked: its next blow lands harder.",
    markedHit: "The Mark burns: the blow lands half again as hard.",
    wall: "The pages stack into a wall round you: find the gap!",
    rewrite: "The Errata swirls. The gilt page is moving: strike it before the pages settle!",
    rewritten: "The pages settle. The Errata has rewritten its wounds.",
    broken: "You strike the True Page mid-swirl: the rewrite is spoiled.",
    marginalia: "Half the pages tear away into scribbling swarms. Marginalia! Mind the ink.",
    near: "Loose pages blow past you, against the wind. Something nearby is reading.",
    whirl: "The pages whirl round the Errata, edge-first: get out of the ring!",
    leaves: "Pages fold at the corner and kindle at the edge. Watch where they will land!",
    paste: "A page is flung at you!",
    pasted: "A page is pasted over you: you cannot strike until it peels.",
    stuck: "The pasted page holds your arms: you cannot strike.",
    peeled: "The pasted page peels away. You can strike again.",
    great: "The whole storm folds into one great blade!",
  }),
});

// ---------------------------------------------------------------- the swarm (page-swarm.ts; errata-moves.ts aims it)
// `cards`: the pool's size (made once: page-swarm.ts createSwarm); the art draws `tier` of them (full, balanced, low: the catalogue's 48
// on low, every card's place spread through each shape so any tier's share reads whole). The cards' spring, damping, flutter and spin
// (`reduce`: under reduced motion no flutter and a fifth of the spin). The idle cloud's radii, the swirl's, the Scribbles' and the face's
// size, the hand's palm and fingers.
export const ERRATA_SWARM = Object.freeze({
  cards: 120, tier: Object.freeze({ full: 120, balanced: 84, low: 48 }),
  pull: 18, damp: 7, flutter: .18, held: .3, spin: 2.4, reduceSpin: .2, // `held`: the flutter's share while it holds a shape (a hand, a face, a wall)
  cloud: Object.freeze([1.4, 1.4, .9]), swirl: Object.freeze([.3, 2.2, 2.6]), scribble: .55, faceW: 1.5, faceH: 1.9,
  palm: .36, fingers: 5, stride: 73,
  // the Open Hand (canonical frame, before its scale): the palm's share of the cards, its centre and radii, the thumb's share of the rest,
  // each finger [base x, base y, heading, length] (the thumb first), a finger's half width
  hand: Object.freeze({ palm: .34, palmX: 1.15, palmR: Object.freeze([1, .82]), thumbShare: .16, fingerW: .13,
    fingers: Object.freeze([Object.freeze([1.05, -.78, -.95, 1.15]), Object.freeze([1.95, -.52, -.2, 1.55]), Object.freeze([2.1, -.17, -.06, 1.9]), Object.freeze([2.1, .2, .06, 1.75]), Object.freeze([1.95, .55, .2, 1.35])]) }),
  grain: 7, // how fast (a second) a held shape's pages turn to lie with it, and back to tumbling (errata-moves.ts alignPose)
  follow: 22, // how fast (a second) the cards a fast shape pins (the whirl, the great blade, thrown and pasted pages) close on their places
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (the shared world-beast calibration, BEAST_THREAT): the Folio Wall is its big hit, the Open Hand a heavy one; the
// Blades and the ink chip, the Face deals nothing (it Marks). Wind-ups are the base ones (the game's world-boss pacing stretches them:
// monster-pack.ts packWindupScale). Its own frame runs every move (errata-moves.ts). `field`: a clock of its own, never picked (the
// Rewrite and the ink).
export const ERRATA_ATTACKS = Object.freeze({
  errHand: { id: "errHand", name: "Open Hand", range: [0, 4], cooldown: 4, windup: .7, active: .3, recover: .7, damage: 1.1, tags: ["melee", "cone"], text: "The pages fold into a giant open hand over a marked cone and slap down. Step out of the cone to the side, or roll through." },
  errBlades: { id: "errBlades", name: "Paper Blades", range: [2, 8], cooldown: 6, windup: .8, active: .9, recover: .6, damage: .55, tags: ["ranged", "sweep"], text: "Three long blades of pages run down marked lanes; each cut leaves a Papercut that bleeds for a few seconds. Stand between the lanes." },
  errFace: { id: "errFace", name: "The Reading Face", range: [0, 12], cooldown: 12, windup: 1.2, active: .4, recover: .6, damage: 0, mark: 1.5, tags: ["ranged", "gaze"], text: "A huge face of pages forms and reads you down a cone of text. Caught in it when it ends, you are Marked: its next blow lands half again as hard. Dodge through the gaze or put something between you." },
  errWall: { id: "errWall", name: "Folio Wall", range: [0, 6], cooldown: 13, windup: .6, active: 2, recover: .7, damage: 1.5, big: true, tags: ["ground", "trap"], text: "Pages stack into a ring wall round you with a single gap. Two seconds later the wall collapses inward. Leave through the gap, or roll through the wall before it falls." },
  errWhirl: { id: "errWhirl", name: "Page Whirlwind", range: [0, 3.6], cooldown: 9, windup: .9, active: 1.5, recover: .6, damage: .35, tags: ["melee", "area"], text: "The pages spin into a flat whirlwind round the Errata, edge-first, cutting everything inside the ring on the ground. Get out of the ring before it opens." },
  errLeaves: { id: "errLeaves", name: "Kindled Leaves", range: [2, 11], cooldown: 8, windup: .8, active: 1.4, recover: .5, damage: .45, tags: ["ranged", "blast"], text: "Five pages fold at the corner and kindle at the edge, then are flung one by one; each bursts where it lands. The landings are marked: the first where you stand, the rest round it. Keep moving." },
  errPaste: { id: "errPaste", name: "Paste", range: [1.5, 10], cooldown: 16, windup: .7, active: .7, recover: .5, damage: .15, tags: ["ranged", "disable"], text: "A single page is flung down a marked lane. Caught, it is pasted over you: you cannot strike until it peels, though you can still move and dodge. It peels by itself in a few seconds, faster with every dodge." },
  errGreat: { id: "errGreat", name: "Page Blade", range: [0, 6.4], cooldown: 9, windup: 1, active: .45, recover: .8, damage: 1.2, tags: ["melee", "sweep"], text: "The whole storm folds into one great blade, draws back and swings through a marked arc. Roll through the swing, step out past its tip, or get in under the hilt." },
  errRewrite: { id: "errRewrite", name: "Rewrite", range: [0, 32], cooldown: 1, windup: 3, active: 0, recover: 0, damage: .3, field: true, tags: ["heal"], text: "At two thirds and one third of its health the swarm swirls and the True Page moves; the shed pages fly back and heal it, unless you strike the True Page before they settle." },
  errInk: { id: "errInk", name: "Marginalia", range: [0, 32], cooldown: 1.3, windup: .5, active: 4, recover: 0, damage: .4, field: true, tags: ["ground", "hazard"], text: "From half its health, three scribbling swarms write lines of ink on the ground. Wet ink is harmless for a moment; then keep off the lines." },
});
export const ERRATA_MOVES = Object.freeze(Object.keys(ERRATA_ATTACKS));
export const ERRATA_PICKED = Object.freeze(ERRATA_MOVES.filter((id) => !ERRATA_ATTACKS[id].field)); // chosen by weight
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random); after the Reading Face its two heavy blows weigh
// `afterFace` times as much (it reads you, then strikes).
// After a Paste lands, its pressing blows (the Open Hand, the Page Blade, the Kindled Leaves) weigh `afterPaste` times as much.
export const ERRATA_WEIGHTS = Object.freeze({ errHand: 4, errBlades: 3, errFace: 2, errWall: 2, errWhirl: 2, errLeaves: 2.5, errPaste: 1.5, errGreat: 2.5, afterFace: 3, afterPaste: 2.5 });
// Bounded pools on it (made once, e.errFx): ground marks (the cone, lanes, the gaze, the ring), ink lines (at most 12), bursts; the swarm's
// cards (page-swarm.ts, one Float32Array pool), at most three Scribbles drawn from it; one actor.
export const ERRATA_CAPS = Object.freeze({ marks: BEAST_TELL_KINDS.errata.cap /* its tells (beast-tells.ts; 8 before) */, ink: 12, bursts: 10, cards: ERRATA_SWARM.cards, scribbles: 3, actors: 1 });

// ---------------------------------------------------------------- its Echo: Erratum (1 notch)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for an Errata slain before
// (grantSlainEchoes reads save.worldBeasts.errata.slain). Once every `cooldown` ms, a blow that would fell her (any blow but a fall into a
// hazard or a pit) is rewritten: she stands at `hp` health, guarded `guard` ms, pushed `push` tiles from the nearest foe (errata-hooks.ts
// errataRewrite, one line in game.ts). Its clock is a player clock (game.ts PLAYER_CLOCKS echoErratumReadyAt: paused with the game and
// resumed on reload).
export const ERRATUM_ECHO_ID = ERRATA_ID;
export const ERRATUM = Object.freeze({ cooldown: 20000, hp: 1, push: 2, guard: 500, flash: .7, color: "#ffd77a" });
export const ERRATUM_TEXT = `Once every ${ERRATUM.cooldown / 1000} s, a blow that would fell you is rewritten: you stand at ${ERRATUM.hp} health and are pushed ${ERRATUM.push} tiles clear.`;
export const ERRATUM_ECHO = Object.freeze({ name: "Erratum", cost: 1, trigger: "hurt", module: "erratumRewrite", creature: ERRATA_NAME, certain: true, text: ERRATUM_TEXT });

// ---------------------------------------------------------------- its material (boss-skins.ts BOSS_MATERIALS.giltLeaf)
// One Gilt Leaf on the first kill and one on every kill after (bossMaterialDrop, game.ts defeatEnemy). `pending`: no cosmetic is made
// from it yet; a later cosmetics pass adds its recipe.
export const ERRATA_MATERIAL = Object.freeze({ key: "giltLeaf", name: "Gilt Leaf", word: "gilt leaf", every: 1, first: 1, pending: true,
  text: "A Gilt Leaf: a strip of the True Page's gold edge. When you look away, the letters on it change." });

// ---------------------------------------------------------------- its journal page (once, on the first kill: errata-hooks.ts)
export const ERRATA_PAGE = Object.freeze({ id: "errata-page", title: "The Errata",
  text: "Among the blank pages the Errata left behind, one still has writing on it, a list headed Corrections: \u201cFor 'the road home' read 'the road'. For 'he did not come' read 'he has not come yet'. For 'the Wayfarer' read your name.\u201d The last line is still being written." });
