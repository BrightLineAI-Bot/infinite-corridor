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
//
// Where: the world-beast pool from POOL version ERRATA_POOL_FROM (world-beasts.ts POOL_JOIN; after the Gnomon at 4 and the Lodestar Keel
// at 5; the Stormwheel takes 6), ring `minDepth` out, Aperture tier ERRATA_APERTURE, on the ground the Wayfarer has read only
// (ERRATA_POOL: an Overland Castle's keep country, a hamlet's outskirts, a Pentagon's footprint). It never retreats on foot: it scatters
// and is gone (home "keeps", the old keeps' margins).
//
// This module is data: its numbers (ERRATA), shapes' sizes (ERRATA_SWARM), moves (ERRATA_ATTACKS, spread into monster-pack.ts
// ATTACK_MODULES for their names, text and tags), world-beast row (ERRATA_PROFILE), pool joining (ERRATA_POOL), its material
// (boss-skins.ts BOSS_MATERIALS.giltLeaf), its journal page (ERRATA_PAGE) and its Echo, Erratum (ERRATUM, ERRATUM_ECHO). The swarm is
// page-swarm.ts (the reusable morph-target swarm), the runtime errata-moves.ts, the game hooks errata-hooks.ts, the art errata-render.ts
// and close-view-beast-errata.ts.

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

// ---------------------------------------------------------------- how it joins the pool (world-beasts.ts POOL_JOIN)
// ERRATA_POOL_FROM is the one constant its POOL version is read from (world-beasts.ts POOL.version and its row's `from`): renumber it here
// if the order of the new bosses changes. A joined member (the Gnomon's rule): it takes a section by replacement, at its own hashed roll
// (`version` names the roll's stream), its weight's share of the whole pick, only on its own ground: a section within `near.keep`
// sections of an Overland Castle (landscape.ts castleSection; its own section is the "castle" biome, `biomes`), within `near.hamlet` of a
// hamlet (settlements.ts hamletSection: its outskirts), or inside a Pentagon's footprint (pentagon.ts pentagonCentre and pentagonAt).
export const ERRATA_POOL_FROM = 7;
export const ERRATA_POOL = Object.freeze({ version: 1, from: ERRATA_POOL_FROM, weight: 1.5, biomes: Object.freeze(["castle"]), regions: Object.freeze([]), regionVersion: 11,
  near: Object.freeze({ keep: 2, hamlet: 1 }), pentagon: true });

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
  face: Object.freeze({ length: 10, half: .32, track: .75, mark: 1.5, markFor: 12, height: 2.2, toView: .6 }),
  // Folio Wall: a ring of pages `radius` tiles round her (where she stood at the wind-up's start), `gap` radians either side of its gap
  // (turned from the mass's side by a hashed one of `gapTurns`); it stands through the active phase (`stand` s) and collapses inward in
  // the first `collapse` s of its recovery; inside it then: the big hit. Crossing the wall elsewhere cuts (`cut` of the blow, once every
  // `cutEvery` s)
  wall: Object.freeze({ radius: 3, gap: .32, gapTurns: Object.freeze([2.4, -2.4, 3.14, 1.9, -1.9]), stand: 2, collapse: .35, cut: .25, cutEvery: .5, pad: .15 }),
  // Rewrite, at each of `at` (shares of its health): it swirls `swirl` s (no move), the True Page moves to the mass's other side, and its
  // shed pages are reclaimed: it heals `heal` of its health at the end unless she strikes the True Page during the swirl
  rewrite: Object.freeze({ at: Object.freeze([.66, .33]), swirl: 3, heal: .05 }),
  // Marginalia (from `at` of its health): `scribbles` Scribble swarms (each `cards` pages) wander `ring` tiles round her at `speed` tiles a
  // second; each lays a line of ink `length` long every `every` s (wet for `wet` s first: harmless, drawn thin), which lasts `life` s
  // (`burnLife` of it while the Errata burns); standing on ink (within `half` of a line) she takes the ink's chip once every `tick` s
  marginalia: Object.freeze({ at: .5, scribbles: 3, cards: 20, ring: Object.freeze([2, 4.5]), speed: 2.2, every: 1.3, length: 2.2, wet: .5, life: 4, burnLife: .5, half: .3, tick: .6 }),
  // shed pages: as it is hurt, up to `max` of its main pages fall to the ground (its health lost since the last Rewrite, `per` of its
  // health a page's worth); a Rewrite reclaims them
  shed: Object.freeze({ max: 30, span: .33 }),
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
  errRewrite: { id: "errRewrite", name: "Rewrite", range: [0, 32], cooldown: 1, windup: 3, active: 0, recover: 0, damage: .3, field: true, tags: ["heal"], text: "At two thirds and one third of its health the swarm swirls and the True Page moves; the shed pages fly back and heal it, unless you strike the True Page before they settle." },
  errInk: { id: "errInk", name: "Marginalia", range: [0, 32], cooldown: 1.3, windup: .5, active: 4, recover: 0, damage: .4, field: true, tags: ["ground", "hazard"], text: "From half its health, three scribbling swarms write lines of ink on the ground. Wet ink is harmless for a moment; then keep off the lines." },
});
export const ERRATA_MOVES = Object.freeze(Object.keys(ERRATA_ATTACKS));
export const ERRATA_PICKED = Object.freeze(ERRATA_MOVES.filter((id) => !ERRATA_ATTACKS[id].field)); // chosen by weight
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random); after the Reading Face its two heavy blows weigh
// `afterFace` times as much (it reads you, then strikes).
export const ERRATA_WEIGHTS = Object.freeze({ errHand: 4, errBlades: 3, errFace: 2, errWall: 2, afterFace: 3 });
// Bounded pools on it (made once, e.errFx): ground marks (the cone, lanes, the gaze, the ring), ink lines (at most 12), bursts; the swarm's
// cards (page-swarm.ts, one Float32Array pool), at most three Scribbles drawn from it; one actor.
export const ERRATA_CAPS = Object.freeze({ marks: 8, ink: 12, bursts: 10, cards: ERRATA_SWARM.cards, scribbles: 3, actors: 1 });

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
