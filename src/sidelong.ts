// The Sidelong (2026-12-28; the boss catalogue's W5, approved by Tim: "finish the bosses and make all those echoes and all their stuff
// available once they're defeated"): a long-limbed, eyeless thing that lives at the edge of your sight. A thin tall body about four
// tiles high, folded over like a wading bird asleep on one leg, grey as wet bark, with four long jointed arms of six segments each that
// can reach nine tiles. It keeps behind the Wayfarer, just out of her view, and reaches in. An original design: no borrowed names, art
// or levels.
//
// The twist: where she faces. Its body keeps to a band behind her (SIDELONG.band, opposite her facing: game.save.lastAim, which the
// stick, the aim, the target lock and Close View's steering all write), gliding round to stay unwatched. A "seen" test (inside her view
// cone and range, not behind cover; one dot product a frame) drives both its mind and the damage gate: unseen it takes `taken.unseen` of
// every blow (a rear-hitting move still tells a little); caught in her sight it freezes and takes `taken.caught` times every blow for
// `caught.window` s (the first blow of a catch staggers it, and the clock waits out the stagger); then it shrieks (a knockback ring) and
// flees, faded out, to the edge behind her again. Its arms can be struck wherever they lie (`taken.arm` of her weapon's hit: the swing
// hook, sidelong-hooks.ts sidelongSwing). At `images.at` of its health it splits its image: Both Edges, one real and one false (the false
// one takes nothing and bursts when struck or looked at too long), and both reach in at once.
//
// Where: the world-beast pool, ring `minDepth` out, Aperture tier SIDELONG_APERTURE, on the Stalker's ground only: the Blight Mire and the
// Sunken Fen (biomeFor's "blight" and "swamp") and the deep woods (a forest region), and only from POOL version SIDELONG_POOL_VERSION
// (world-beasts.ts POOL_JOIN: a journey's sections on an older version claim exactly as before). The catalogue's "night only" is not
// built: the game has no world clock, so the same ground and ring gates stand without it. It goes home to the Blight Mire, fading.
//
// This module is data: its numbers (SIDELONG), moves (SIDELONG_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names, text
// and tags), world-beast row (SIDELONG_PROFILE), pool joining (SIDELONG_POOL), its art's sizes (SIDELONG_VIEW) and its Echo, Corner of
// the Eye (CORNER_EYE, CORNER_EYE_ECHO). Its material, Sidelong Sinew, is boss-skins.ts BOSS_MATERIALS's (the first kill and every kill
// after). The runtime is sidelong-moves.ts, the game hooks sidelong-hooks.ts, the art sidelong-render.ts. Close View draws it as its
// Standard View billboard (close-view-beasts.ts: a beast outside the roster keeps its billboard), and its screen-edge arrows, its Lights
// Out and Corner of the Eye's markers over the view in both (sidelong-render.ts drawSidelongView).

export const SIDELONG_KIND = "sidelong";
export const SIDELONG_ID = "sidelong"; // its world-beast id (WORLD_BEASTS key), its pack kind and its Echo's id
export const SIDELONG_NAME = "The Sidelong";
export const isSidelong = (e) => e?.kind === SIDELONG_KIND;

// ---------------------------------------------------------------- the pool version it joins at (world-beasts.ts POOL, POOL_JOIN)
// Its own single constant, so a release that joins other members first can renumber it in one place. A save on an older version moves up
// as it is normalised (world-beasts.ts ensureBeastRotation); below it, it is no candidate at all.
export const SIDELONG_POOL_VERSION = 4;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.sidelong)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched). Its vitals are a world boss's
// (beastProfileVitals, the Wayfarer-only tuning below ring 100 phased into the region's by 150, and Beast Torment, as for every world
// beast); `hitsToKill` counts plain blows (taken 1), so caught it falls about `taken.caught` times as fast. Its blows are the shared beast
// calibration times each move's `damage`.
export const SIDELONG_PROFILE = Object.freeze({
  kind: SIDELONG_KIND, name: SIDELONG_NAME, chance: 0, minDepth: 8, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 120, hpPerLevel: 53, damageShare: .2, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 225, rewardPerLevel: 22,
  home: "mire", retreatMoves: "through",
  flee: "The Sidelong folds its arms in against its body and is not there when you turn. Somewhere behind you, toward the Blight Mire, a long shape goes still among the reeds.",
  homeLine: "Out in the Blight Mire the reeds lean all one way, as if something tall had just stepped between them, and then they stand up again. The Sidelong is home.",
  arrive: "Something is standing just where you are not looking. When you turn it is not there; when you look away, it is. The Sidelong is here.",
  slain: "You turn, and this time it does not move. The Sidelong unfolds all the way for the first time, longer than you thought anything could be, and lies down in the mud like a fallen heron.",
  gone: "The Sidelong has watched you long enough. The feeling at the edge of your sight goes away; you could almost believe it was never there.",
});
export const SIDELONG_APERTURE = 7; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the catalogue's tier 7

// ---------------------------------------------------------------- how it joins the pool (world-beasts.ts POOL_JOIN)
// A joined member, from POOL version `from`: on its ground only (a section of one of biomeFor's `biomes`, or of one of the landscape
// regions `regions` at version `regionVersion`: the deep woods), by replacement at its own hashed roll (`version` names the roll's
// stream), its weight `weight` (times its rotation boost) among the free beasts' weights there, so every section it does not take goes to
// the very beast the version before it gave.
export const SIDELONG_POOL = Object.freeze({ from: SIDELONG_POOL_VERSION, version: 1, weight: 1.5, biomes: Object.freeze(["blight", "swamp"]), regions: Object.freeze(["forest"]), regionVersion: 5 });

// ---------------------------------------------------------------- the numbers (every one here, for tuning after a phone try)
export const SIDELONG = Object.freeze({
  version: 1,
  radius: .55, // its body radius for blows (tiles)
  wake: 12, // how near she comes before it wakes (tiles)
  // The band it keeps behind her (tiles from her): `near`..`far`, at `rear` radians either side of straight behind (a hashed side, which
  // swaps each time it flees); it glides round her at `turn` radians a second and in or out at `ease` a second. Portrait phones show about
  // six tiles either side of her (renderer.ts: 390 to 412 pixels wide), so its band sits at the edge of their width.
  band: Object.freeze({ near: 3.4, far: 4.6, rear: .55, turn: 1.5, ease: 2.5, inset: 1 }),
  // The seen test: within `range` tiles (`dark` of it during Lights Out), inside the cone whose half-angle's cosine is `cone`, with a clear
  // line from her to it (game.ts los: not behind cover).
  seen: Object.freeze({ range: 9, cone: .6, dark: .6 }),
  // What it takes of every blow: unseen `unseen`, caught (seen) `caught` times, its arms `arm` of her weapon's hit, fleeing nothing.
  taken: Object.freeze({ unseen: .2, caught: 3, arm: .4, fleeing: 0 }),
  // Caught: seen for `window` s (unseen, the clock falls `decay` a second); the first blow of a catch staggers it `stagger` s (the clock
  // waits); it rests `rest` s after a flight before it can be caught again.
  caught: Object.freeze({ window: 1.2, decay: 1, stagger: .8, rest: .6 }),
  // The shriek as it is caught out: a ring round it to `radius` tiles over `grow` s (once on her: Caught's damage, pushed `push` tiles);
  // then it flees: fades out over `fade` s, stands hidden `hide` s (moved to the band behind her), and fades in over `fade` s.
  shriek: Object.freeze({ radius: 3.6, grow: .35, push: 1.4 }),
  flee: Object.freeze({ fade: .3, hide: .35 }),
  first: 1.4, // s before its first move once woken
  // Back from a flight it reaches in at once (even if she has already turned): these moves in turn, the flights counted.
  ambush: Object.freeze(["sdlReach", "sdlReach", "sdlGrasp"]),
  gap: 1, // s it waits between one move and the next
  // Long Reach: an arm of `segs` segments comes in along a marked lane `half` tiles either side, `length` long from its body; the lane
  // follows her for the first `track` of the wind-up, then holds. It lies where it fell `lie` s (struck there for `taken.arm`).
  reach: Object.freeze({ length: 9, half: .62, track: .55, lie: .7, segs: 6 }),
  // Two-Handed Grasp: two arms close from either side of her, `span` tiles out along the line across its reach, `half` tiles deep along
  // it (so a dodge forward or back clears it and a sideways one does not); the spot follows her for the first `track` of the wind-up.
  // Caught, she is held `hold` s; each attack or dodge press takes `mash` s off, down to `floor` s left; let go, she is pushed `throw`.
  grasp: Object.freeze({ span: 3, half: .9, track: .5, hold: 1.4, mash: .25, floor: .35, throw: 1 }),
  // Lights Out: for `last` s the view closes to `vignette` of itself (sidelong-render.ts), her seen range is `seen.dark` of itself, and
  // each Long Reach comes twice, the second `again` s after the first ends.
  lightsOut: Object.freeze({ last: 6, vignette: .6, again: .35 }),
  // Both Edges (at `at` of its health): the two images stand `rear` radians either side of straight behind her (one at each edge of her
  // sight), the false one mirrored across her facing; seen for `seen` s or struck, it bursts and forms again `again` s later; its arm
  // reaches in beside the real one's. The split makes it pause `stagger` s.
  images: Object.freeze({ at: .45, rear: 1.25, seen: .6, again: 6, stagger: 1 }),
  // Footfall Mimic: one beat (`late` s) after each `step` tiles she walks, a footfall at its feet (a ripple, sidelong-render.ts).
  mimic: Object.freeze({ step: 1.25, late: .42, life: .6 }),
  // Her swing at an arm or the false image (sidelong-hooks.ts sidelongSwing): within `reach` tiles of it, at most once a `gap` s.
  struck: Object.freeze({ reach: 1.7, gap: .3 }),
  text: Object.freeze({
    caught: "You catch it at the edge of your sight. It shrieks and is gone!",
    staggered: "Caught in your sight, it reels!",
    two: "The Sidelong splits its image: one at each edge of your sight. Only one is real. Both Edges!",
    fake: "The false image bursts like breath on glass.",
    dark: "The light goes out round you. Lights Out!",
    held: "Its long hands close on you. Struggle: attack or dodge, again and again!",
    freed: "You tear free of its hands.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` x its damage (the shared world-beast calibration, BEAST_THREAT): the Grasp is its big hit (two or three take a strong build),
// Long Reach a heavy one, Caught's shriek chip. Lights Out strikes nothing itself. Footfall Mimic is a passive with no blow. Wind-ups are
// the base ones (the world-boss pacing stretches them: monster-pack.ts packWindupScale). Its own frame runs every move (sidelong-moves.ts).
export const SIDELONG_ATTACKS = Object.freeze({
  sdlReach: { id: "sdlReach", name: "Long Reach", range: [0, 9], cooldown: 2.2, windup: .75, active: .2, recover: .5, damage: 1, tags: ["melee", "reach"], text: "One arm comes in from beyond your sight along a marked lane, an arrow at the edge of your view showing where from. Step off the lane; the arm lies there a moment, and can be struck." },
  sdlGrasp: { id: "sdlGrasp", name: "Two-Handed Grasp", range: [0, 9], cooldown: 7, windup: .9, active: .25, recover: .8, damage: 1.5, big: true, tags: ["melee", "grab"], text: "Two arms close on you from both sides. Dodge forward or back, not sideways. Caught, mash attack or dodge to tear free." },
  sdlDark: { id: "sdlDark", name: "Lights Out", range: [0, 12], cooldown: 18, windup: 1, active: .3, recover: .5, damage: 0, tags: ["control"], text: "It snuffs the light round you: your view closes in for six seconds, it is harder to catch, and every Long Reach comes twice." },
  sdlShriek: { id: "sdlShriek", name: "Caught", range: [0, 99], cooldown: 0, windup: 0, active: .35, recover: 0, damage: .4, passive: true, tags: ["ground"], text: "Catch it in your sight and it freezes, and your blows land three times over; the first one makes it reel. Hold it in view too long and it shrieks, a ring that knocks you back, and flees to the edge behind you." },
  sdlMimic: { id: "sdlMimic", name: "Footfall Mimic", range: [0, 99], cooldown: 0, windup: 0, active: 0, recover: 0, damage: 0, passive: true, tags: ["passive"], text: "It echoes your footsteps one beat late: watch for the ripple of its feet on the side it is on." },
});
export const SIDELONG_MOVES = Object.freeze(Object.keys(SIDELONG_ATTACKS));
export const SIDELONG_CHOSEN = Object.freeze(SIDELONG_MOVES.filter((id) => !SIDELONG_ATTACKS[id].passive)); // the moves it picks
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const SIDELONG_WEIGHTS = Object.freeze({ sdlReach: 5, sdlGrasp: 3, sdlDark: 2 });
// Bounded pools on it (made once, e.sdlFx): ground marks (lanes, the grasp's band), bursts (the shriek, the false image), footfalls;
// four arms (a fixed list, e.sdlArms); at most two images (the real one and the false one); one actor.
export const SIDELONG_CAPS = Object.freeze({ marks: 6, bursts: 8, steps: 4, arms: 4, images: 2, actors: 1 });

// ---------------------------------------------------------------- its art's sizes (sidelong-render.ts; tiles and pixels)
// Height drawn at `lift` of the tile per tile up; the body (`height` tall, folded over), the arms' segment width; the screen-edge arrows (`arrow` pixels long, `inset` from the edge, at
// least `minAlpha` strong, so a phone always shows where a reach comes from; clear of the HUD: `hud` the top and bottom shares of the
// height its bars and buttons cover, portrait and wide); unseen it is drawn at `unseenAlpha`.
export const SIDELONG_VIEW = Object.freeze({ lift: .8, height: 4, fold: .55, armWidth: .16, arrow: 34, inset: 30, minAlpha: .7, unseenAlpha: .42, hud: Object.freeze({ portrait: Object.freeze([.14, .3]), wide: Object.freeze([.1, .2]) }), marker: 16, markerReach: 14, markers: 8 });

// ---------------------------------------------------------------- its Echo: Corner of the Eye (1 notch)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for a Sidelong slain before
// (grantSlainEchoes). Foes behind her (outside a half-angle whose cosine is `behind`, within `reach` tiles; at most `markers`) are drawn
// with a marker at the screen's edge, and her first blow on a foe that has not noticed her yet deals `bonus` more (sidelong-hooks.ts
// sidelongTick: every blow it takes while it is unaware: the taken share hit-cast-passives.ts vulnScale and game.ts's melee path read).
export const CORNER_EYE_ECHO_ID = SIDELONG_ID;
export const CORNER_EYE = Object.freeze({ bonus: .25, behind: -.2, reach: 14, markers: 8, color: "#d8e4ff" });
export const CORNER_EYE_TEXT = `Foes behind you are marked at the edge of your view, and your first blow on a foe that has not noticed you deals ${Math.round(CORNER_EYE.bonus * 100)}% more.`;
export const CORNER_EYE_ECHO = Object.freeze({ name: "Corner of the Eye", cost: 1, trigger: "passive", module: "cornerEye", passive: true, creature: SIDELONG_NAME, certain: true, text: CORNER_EYE_TEXT });
