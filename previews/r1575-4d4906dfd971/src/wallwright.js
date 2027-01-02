// The Wallwright (Tim, 2026-12-28: "finish the bosses and make all those echoes and all their stuff available once they're defeated";
// design catalogue M2; reworked the same day from Tim's wave-2 notes: "its back is a workers' quarters, a walking work site"): a mid-boss
// that roams every biome, most of all near keeps and castles, and holds keep floors, Pentagon halls and crossings. A hunched mason-beetle
// about two tiles by three: six stubby legs, a broad trowel for a forelimb, a lamp for an eye, wing cases it can open, and on its back a
// walking work site: a timber quarters with a lit window, scaffold poles, a little crane, stacked stone, and the workers who live there.
// It builds the fight as it goes, it blows up what it builds, and when its hod is empty it pulls its own work back into a rolling boulder.
//
// Its moves (every one marked on the ground a beat before it lands; the marks are its own pool, drawn by wallwright-render.ts):
//   wallTrowel   Trowel Smack: a short swing of the trowel in front of it, knocking her back.
//   wallMortar   Mortar Lob: three gobs of wet mortar onto three marks round her; a hit slows her, and the mortar lies on the ground a while.
//   wallCourse   Lay Course: three to five stone blocks, two high, on a marked line behind her, across her way back.
//   wallPillbox  Pillbox (a slit shooter): a 2 x 2 box with an arrow slit; a sentry inside looses a bolt every WALL.pillbox.every s.
//   wallRamp     Ramp and Drop: a two-block ramp toward her; it climbs it and drops on her marked spot.
//   wallHurl     Block Hurl: it lifts a block off its back and throws it at her marked spot; the block lands as rubble, one high.
//   wallMortarBox Mortar Box: a squat box with a mortar tube; it lobs a shell at her every WALL.mortarBox.every s, each landing marked.
//   wallHive     Barracks Box: a box of its workers' quarters that lets out worker beetles (biters), soldier ants with muskets (gunners)
//                and flying swarms, a few at a time; each lasts WALL.mites.life s, then crumbles back to dust (wallMiteFrame).
//   wallDemo     Demolition: two or three charge blocks round her, banded red: timed (a fuse burning down) or proximity (armed, they
//                blow when she comes near). Every fuse shows its blast ring before it goes; breaking a charge block disarms it.
//   wallStage    False Floor (its lure): a low stage of stone, one high, laid across her way: the easy way over its walls. Mined: when she
//                stands on it the joints spark (WALL.stage.warn s) and it blows out under her (fall damage). Off it in time, nothing.
//   wallCaveIn   Cave-In: it walls her round, one gap left on the far side, and the walls lean in (WALL.cave.warn s, the floor inside
//                marked) and come down on whoever is still inside. The path check holds: the gap is always a way out.
//   wallRush     Hod Rush: it lowers its head and charges a marked lane; into stone it dazes itself, as the boulder does.
//   wallFlight   Wing Pass: it opens its wing cases and flies a marked lane over her; its wings strike as it passes and it drops a
//                grenade on each marked ring behind it.
//   wallSticky   Sticky Charge: it flings a charge of tar and powder at her marked spot. Hit, it sticks to her, ticks (its ring on her)
//                and goes off: good damage, never a kill (she is left on her feet). Missed, it sticks to the ground and goes off there.
//   wallBoulder  Boulder Charge (Load-Bearing only): it pulls blocks back off its walls into a boulder and charges a marked lane with it.
//   Load-Bearing at half health (WALL.phase.at): its hod is empty; it builds no more; it throws, charges, flies and pulls its work back.
// The twist: the arena keeps changing, and every structure can be broken or used. A path check runs after every build (wallBuildOk): the
// build is refused (trimmed first, for a course) if it would seal her in, cut her off from every way out she had, or from the Wallwright.
// Every trap is dangerous, never unavoidable: each has its own mark and a beat to leave it (WALL.stage.warn, WALL.cave.warn, the fuses).
//
// Its stonework is ordinary traversal-block stone on the map's tiles (building.js?v=r1575-4d4906dfd971's stone record: a `perch` one or two levels up, so only
// the Wayfarer may climb it, and only one level at a time), laid and lifted through the game's hooks (wallwright-hooks.ts). Each structure
// has a stand-in body (kind WORKS_KIND, "the stonework"): the face of the structure nearest her, so every blow, tool, shot and spell she has
// can strike it as it strikes any foe. A course, ramp, stage, cave or charge row loses a block for each block's worth of damage; a pillbox,
// a mortar box or a barracks box stands whole until it breaks. A stand-in pays nothing and is not a kill (wallwright-hooks.ts wallWorkFell).
// Its workers (kind MITE_KIND) are creatures: regionally scaled as everything born in the ground (wallwright-hooks.ts spawnWallMite), at
// most WALL.hive.alive of them at once, each gone after WALL.mites.life s; they pay nothing.
//
// Bounded for the phone: every pool lives on the creature, allocated once (WALL_CAPS); at most WALL_CAPS.works stand-ins and
// WALL.hive.alive workers. Every choice is hashed from stable ids (its id, its move count): no Math.random. The path check is a flood over
// the map's tiles, twice a build, capped at WALL.path.cap tiles, into one reused buffer. A reload resumes no move (resetWallRuntime); its
// standing structures stand again where they stood (wallwright-hooks.ts wallRestore); its traps and charges are spent.
//
// Pure: imports random.ts only, so the pack, the game, both views and the tests may import it. game.ts calls the hooks module.
//
// The pose contract the art reads (never timing): e.wallState ("walk" | "build" | "smack" | "lob" | "throw" | "climb" | "air" | "fly" |
// "rush" | "charge" | "dazed"), e.wallHeading { x, y }, e.wallStep (tiles walked: the legs), e.wallHod (stones on its back, 0 ..
// WALL.hod.max), e.wallLift (levels up: 0 on the ground, 2 atop its ramp, WALL.flight.lift in flight), e.wallTrowel (0 down .. 1 raised),
// e.wallWings (0 shut .. 1 open), e.wallCarry (0 .. 1 a block raised to throw), e.wallPhase (1, 2 Load-Bearing), e.wallBoulder (0 .. 1 the
// boulder in its arms), e.wallFx (the pools; its clock). A worker: e.wallMiteRole, e.wallMiteWind (0 .. 1 its bite or aim), e.wallMiteStep.
import { hashSeed } from "./random.js?v=r1575-4d4906dfd971";

const TAU = Math.PI * 2;
const f = Object.freeze;
export const WALL_KIND = "wallwright";
export const WORKS_KIND = "wallworks";
export const MITE_KIND = "wallmite"; // its workers (the rework): worker beetles, soldier ants, flying swarms
export const isWall = (e) => e?.kind === WALL_KIND;
export const isWallWork = (e) => e?.kind === WORKS_KIND;
export const isWallMite = (e) => e?.kind === MITE_KIND;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 1000) / 1000;

// ---------------------------------------------------------------- the numbers (every one here; the moves' own in WALL_ATTACKS)
export const WALL = f({
  version: 1, ring: 5,
  // its power (tuneWall): base vitals the region's ordinary threat then takes, as every creature in its ground (game.ts regionalScale), as the
  // Hoopwarden's; an average full build at its ring needs about the Foundry Bailiffs' fight (tests/wallwright.test.ts duels at a full build's
  // share). Near the Refuge its health is `early.hp` × more, fading to × 1 by ring `early.until`.
  profile: f({ name: "The Wallwright", speed: 1, attackGap: .6, staggerResistance: .9 }),
  vitals: f({ hp: 31000, damage: 92 }), early: f({ hp: 1.8, until: 400 }),
  // far out (the rework, Tim's rule: at or above the Bailiffs at every stage) its health rises from × 1 at ring `from` to × `hp` at ring `to`
  // and beyond; its blows are untouched
  late: f({ from: 450, to: 1000, hp: 1.25 }),
  // its body: `radius` the drawn carapace (tiles; about two by three), `hit` the body radius blows and contact use, `probe` how far ahead a
  // wall stops it
  body: f({ radius: 1.25, hit: .9, probe: .8 }),
  sight: 9, // it notices her within this many tiles (or when struck)
  // between moves it keeps `near`..`far` tiles off her (`close` when its trowel is ready), `speed` tiles a second, turning `turn` radians a second; `idle` its stroll unaware
  roam: f({ speed: 2, turn: 3, near: 3.2, close: 1.4, far: 5.5, idle: .4 }),
  // its hod: `max` stones; one comes back every `refill` s while it still builds (it scoops rubble); a build spends a stone a block
  hod: f({ max: 14, refill: 2.2 }),
  // a block: `share` of its health each; a course or ramp stands `life` s, then crumbles; `level` a course's height (two: too high to jump)
  block: f({ share: .06, life: 18, level: 2 }),
  // Lay Course: `min`..`max` blocks, across her way, `behind` tiles past her from it
  // (`tries`: [× behind, turn radians] in order, when the first line is refused)
  course: f({ min: 3, max: 5, behind: 1.6, tries: f([f([1, 0]), f([1.5, 0]), f([.7, 0]), f([1, .45]), f([1, -.45])]) }),
  // Pillbox: `share` of its health, at most `cap`, `dist` tiles from her off to a side (`side` radians off the line from it to her), standing
  // `life` s; its sentry looses a bolt every `every` s (the first after `first`) while she is within `arc` radians of its slit and `range`
  // tiles; the slit turns toward her `track` radians a second. A bolt flies `speed` tiles a second for `life` s, hits within `r`.
  pillbox: f({ share: .08, cap: 2, dist: f([3.5, 6]), side: f([.9, 2.2]), tries: 8, life: 40, every: 1.6, first: .8, arc: 1.05, range: 10, track: .35,
    bolt: f({ speed: 7, life: 1.6, r: .4 }) }),
  // Ramp and Drop: `climb` s up the ramp, the landing marked `mark` s (`back` tiles short of her, toward the ramp), `leap` s in the air, landing within `r` tiles
  ramp: f({ climb: .5, mark: .55, leap: .45, r: 1.3, back: .8 }),
  // Trowel Smack: within `reach` tiles and `half` radians of its facing; she is knocked `push` tiles
  trowel: f({ reach: 2.4, half: 1.05, push: 1.2 }),
  // Mortar Lob: `count` marks, the first on her, the rest within `spread`; each `r` round; in the air `flight` s; a hit slows her to
  // `slow` for `slowFor` s; each leaves a patch `patch.r` round for `patch.life` s that slows to `patch.slow` while she stands in it
  mortar: f({ count: 3, spread: 1.6, r: .9, flight: .5, slow: .6, slowFor: 2, patch: f({ life: 4, r: .8, slow: .6 }) }),
  // Boulder Charge: it pulls up to `pull` blocks back; charges `speed` tiles a second up to `max`, hitting within `hit` of its body; she is
  // knocked `push`; a wall or block stops it, dazed `daze` s (blows × `dazeMult`); `step` tiles a substep; the lane tracks her until `lock` s
  // before the windup ends
  boulder: f({ pull: 4, speed: 9, max: 10, hit: .45, push: 1.4, daze: 1.8, dazeMult: 1.5, step: .25, lock: .3, width: .9 }),
  // Load-Bearing: below `at` of its health, once; `speed` × faster, `gap` its gap between moves
  phase: f({ at: .5, speed: 1.15, gap: .45 }),
  // ---- the rework (Tim, 2026-12-28 wave 2): every number of the new moves
  // Block Hurl: it lifts a block (`lift` s of the windup), throws it `flight` s on an arc `h` tiles high at a mark `r` round on her; the
  // block lands as rubble one high (`rubble.level`) standing `rubble.life` s, where a block may stand and the path check allows
  hurl: f({ r: .95, flight: .7, h: 2.6, rubble: f({ level: 1, life: 10 }) }),
  // Mortar Box: `share` of its health; at most `cap`; `dist` tiles from her; stands `life` s; a shell every `every` s (the first after
  // `first`) while she is within `range`: its landing marked `warn` s ahead, `r` round, in the air `flight` s
  mortarBox: f({ share: .05, cap: 2, dist: f([3, 6]), tries: 8, life: 24, every: 3.4, first: 1.4, range: 11, shell: f({ r: 1, flight: .9, warn: 1.1 }) }),
  // Barracks Box: `share` of its health; one at a time; `dist` tiles from her; stands `life` s; a worker every `every` s (the first after
  // `first`) while fewer than `alive` of its workers stand, `total` from one box at most
  hive: f({ share: .07, cap: 1, dist: f([3, 6]), tries: 8, life: 32, every: 3.5, first: 1.2, alive: 4, total: 6 }),
  // its workers: each lasts `life` s; `roles` in the order a box lets them out (hashed start). Per role: `hp` and `hit` × the worker's own
  // (regionally scaled) health and blow; `speed` tiles a second. A biter bites within `reach` after a `windup` (marked), every `gap` s; a
  // gunner keeps `near`..`far` off, aims `aim` s (its line drawn), fires a `shot`, every `gap` s; a swarm flies over stone, circling `orbit`
  // tiles off her, and stings within `reach` every `every` s
  mites: f({ life: 60, roles: f(["biter", "gunner", "swarm"]),
    biter: f({ hp: 1, hit: .8, speed: 3, reach: .95, windup: .4, gap: 1.4 }),
    gunner: f({ hp: .8, hit: .6, speed: 2.3, near: 3.5, far: 6.5, aim: .75, gap: 2.6, shot: f({ speed: 8, life: 1.2, r: .35 }) }),
    swarm: f({ hp: .55, hit: .3, speed: 3.4, reach: .8, every: 1, orbit: 1.1 }) }),
  // Demolition: `min`..`max` charge blocks `level` high, `dist` tiles round her (`spread` radians apart); every other one `timed`
  // (a fuse of `fuse` s, its ring drawn the last `show`), the rest `prox` (armed after `arm` s; she within `trip` tiles lights a `warn` s
  // fuse); a blast is `r` round. The row stands `life` s; what has not gone off by then goes off where it stands.
  demo: f({ min: 2, max: 3, level: 1, dist: f([1.8, 3.4]), spread: 1.1, tries: 6, life: 14, r: 1.6, timed: f({ fuse: 3.6, show: 1.6 }), prox: f({ arm: .9, trip: 1.5, warn: .7 }) }),
  // False Floor: a stage `len` blocks across her way by `depth` deep, `level` high, `behind` tiles past her from it; it stands `life` s;
  // she on it lights it: `warn` s of sparks, then it blows out under her
  stage: f({ len: 3, depth: 2, level: 1, behind: 1.5, life: 16, warn: .85 }),
  // Cave-In: a ring `half` tiles out from her tile (its 3 × 3 floor inside), level `level`, one gap (on the side away from it), at least
  // `min` blocks laid; once up the walls lean in `warn` s, then come down on the floor inside
  cave: f({ half: 2, level: 2, min: 9, warn: 1.6 }),
  // Hod Rush: charges `speed` tiles a second up to `max`, hitting within `hit` of its body; she is knocked `push`; into stone, dazed
  // as the boulder (`WALL.boulder.daze`); the lane tracks her until `lock` s before the windup ends
  rush: f({ speed: 8, max: 9, hit: .4, push: 1.2, lock: .3, width: .85 }),
  // Wing Pass: it flies its lane (from it through her, `over` tiles past her, at most `max`) at `speed` tiles a second, `lift` levels up;
  // its wings strike within `hit` + its body; a grenade drops on each of the lane's `drops` (fractions), falling `fall` s, then `fuse` s, `r` round
  flight: f({ speed: 8, lift: 3, over: 3, max: 10, width: 1.1, hit: .55, drops: f([.5, .7, .9]), grenade: f({ r: 1.1, fall: .35, fuse: .45, dmg: .7 }) }),
  // Sticky Charge: flies `flight` s to a mark `r` round on her; on her (within `r` + .1) it sticks to her, else to the ground; its fuse
  // `fuse` s; it goes off `blast` round; never takes her below `spare` health
  sticky: f({ r: .7, flight: .6, fuse: 2.4, blast: 1.4, spare: 1 }),
  // the path check after every build (wallBuildOk): at least `room` tiles stay hers (or all she had, if fewer); a flood visits at most `cap`
  path: f({ room: 30, cap: 6400, checks: 8 }), // `checks`: at most this many path checks a move (a course's trims and tries), so a refusal never costs a burst of floods
  // what it pays on its fall (wallwright-hooks.ts wallPay): × a creature's experience and this many more drops, once (save.wallwrights)
  rewards: f({ xp: 6, drops: 2 }),
  text: f({
    course: "The Wallwright slaps down a course of stone across your way!",
    pillbox: "The Wallwright raises a pillbox: a bolt glints in its slit.",
    ramp: "The Wallwright mortars a ramp and climbs it!",
    refused: "The Wallwright sets down its stone and looks for a better course.",
    phase: "The Wallwright's hod is empty. Load-Bearing: it starts pulling its own walls down!",
    dazed: "The Wallwright's boulder bursts on the stone: it reels, dazed!",
    rushDazed: "The Wallwright rams its own stone: it reels, dazed!",
    mortarBox: "The Wallwright sets down a mortar box: watch where its shells will land.",
    hive: "The Wallwright drops a barracks box: its workers pour out!",
    demo: "The Wallwright plants charge blocks: red bands, fuses burning!",
    stage: "The Wallwright lays a low stage across your way. Its joints are packed with powder.",
    stageLit: "The stage's joints spark! Get off it!",
    cave: "The Wallwright walls you in! Get out through the gap before it falls!",
    caveLean: "The walls lean in!",
    flight: "The Wallwright's wing cases crack open!",
    sticky: "The Wallwright flings a sticky charge!",
    stuck: "A charge is stuck to you! It's going to blow!",
  }),
});
export const WALL_ATTACKS = {
  wallTrowel: { id: "wallTrowel", name: "Trowel Smack", range: [0, 2.2], cooldown: 3.5, windup: .5, active: .2, recover: .5, damage: 1.1, tags: ["melee"], text: "It rears and smacks the trowel down in front of it, knocking you back. Step out of its reach or to its side." },
  wallMortar: { id: "wallMortar", name: "Mortar Lob", range: [3, 8], cooldown: 6, windup: .75, active: .6, recover: .5, damage: .6, tags: ["ranged"], text: "It scoops wet mortar from its hod and lobs it at three marks round you. Leave the marks; the mortar it leaves on the ground slows you." },
  wallCourse: { id: "wallCourse", name: "Lay Course", range: [1.5, 9], cooldown: 7, windup: .9, active: .25, recover: .5, damage: 0, tags: ["build"], text: "It marks a line behind you and slaps down a course of stone, two blocks high, cutting off your way. Break through it, climb round it, or Rift Step past." },
  wallPillbox: { id: "wallPillbox", name: "Pillbox", range: [2, 9], cooldown: 14, windup: 1.2, active: .25, recover: .5, damage: .4, tags: ["build", "ranged"], text: "It raises a stone pillbox with one arrow slit off to your side; a sentry inside fires a bolt through the slit every few seconds. Keep stone between you and the slit, or break it." },
  wallRamp: { id: "wallRamp", name: "Ramp and Drop", range: [2.5, 8], cooldown: 11, windup: .8, active: 1.5, recover: .7, damage: 1.3, tags: ["melee", "leap", "slam"], text: "It builds a two-block ramp toward you, climbs it and drops on the marked spot. Get out from under it; the ramp stays, and gives you its height." },
  wallBoulder: { id: "wallBoulder", name: "Boulder Charge", range: [2.5, 10], cooldown: 7, windup: 1, active: 1.4, recover: .6, damage: 1.35, tags: ["melee", "charge"], text: "Load-Bearing: it rips blocks off its own walls into a boulder and charges the marked lane. Let it hit stone: it stuns itself." },
  // the rework (Tim, 2026-12-28 wave 2). Its biggest blows stay inside the knife-edge it had (Boulder Charge's 1.35).
  wallHurl: { id: "wallHurl", name: "Block Hurl", range: [2.5, 9], cooldown: 6, windup: .7, active: .8, recover: .4, damage: .95, tags: ["ranged"], text: "It heaves a block off its back and throws it at the marked spot. The block stays where it lands." },
  wallMortarBox: { id: "wallMortarBox", name: "Mortar Box", range: [2, 10], cooldown: 16, windup: 1.1, active: .25, recover: .5, damage: .55, tags: ["build", "ranged"], text: "It sets down a box with a mortar tube that lobs a shell at you every few seconds. Each landing is marked: keep moving, or break the box." },
  wallHive: { id: "wallHive", name: "Barracks Box", range: [2, 10], cooldown: 22, windup: 1.3, active: .25, recover: .5, damage: 0, tags: ["build", "summon"], text: "It drops a box from its quarters. Worker beetles, soldier ants with muskets and flying swarms come out of it a few at a time. They crumble after a minute. Break the box to stop them." },
  wallDemo: { id: "wallDemo", name: "Demolition", range: [1.5, 8], cooldown: 13, windup: 1, active: .25, recover: .5, damage: 1.15, tags: ["build", "blast"], text: "It plants red-banded charge blocks round you. A timed one burns down its fuse; a proximity one goes off when you come near. Each shows its blast ring first. Break one to disarm it." },
  wallStage: { id: "wallStage", name: "False Floor", range: [2, 9], cooldown: 15, windup: .9, active: .25, recover: .5, damage: 1.2, tags: ["build", "trap"], text: "It lays a low stage across your way, an easy step over its walls. Its joints are packed with powder: stand on it and they spark, then it blows out from under you. Step off when it sparks." },
  wallCaveIn: { id: "wallCaveIn", name: "Cave-In", range: [1.5, 7], cooldown: 20, windup: 1, active: .25, recover: .5, damage: 1.3, tags: ["build", "trap"], text: "It walls you in, leaving one gap. The walls lean in, then fall on whatever is inside. Get out through the gap, or break a wall." },
  wallRush: { id: "wallRush", name: "Hod Rush", range: [2.5, 10], cooldown: 9, windup: .85, active: 1.3, recover: .6, damage: 1.2, tags: ["melee", "charge"], text: "It lowers its head and charges the marked lane. Sidestep it. If it runs into stone, it stuns itself." },
  wallFlight: { id: "wallFlight", name: "Wing Pass", range: [3, 9], cooldown: 14, windup: .95, active: 1.6, recover: .6, damage: .85, tags: ["melee", "leap"], text: "It opens its wing cases and flies the marked lane over you. Its wings strike as it passes, and it drops a grenade on each marked ring behind it." },
  wallSticky: { id: "wallSticky", name: "Sticky Charge", range: [2, 8], cooldown: 12, windup: .7, active: .7, recover: .4, damage: 1.25, tags: ["ranged", "blast"], text: "It flings a charge of tar and powder at you. If it sticks to you it ticks, then goes off. It hurts, but it never kills. If it misses, it sticks to the ground and goes off there." },
};
export const WALL_MOVES = ["wallTrowel", "wallMortar", "wallCourse", "wallPillbox", "wallRamp", "wallBoulder", "wallHurl", "wallMortarBox", "wallHive", "wallDemo", "wallStage", "wallCaveIn", "wallRush", "wallFlight", "wallSticky"];
// its phases' moves (the rework added the throws, boxes, traps, charges and wings; Load-Bearing builds nothing, but throws, flies and blows)
export const WALL_PHASES = f({ one: f(["wallTrowel", "wallMortar", "wallCourse", "wallPillbox", "wallRamp", "wallHurl", "wallMortarBox", "wallHive", "wallDemo", "wallStage", "wallCaveIn", "wallRush", "wallFlight", "wallSticky"]),
  two: f(["wallTrowel", "wallMortar", "wallBoulder", "wallHurl", "wallFlight", "wallSticky"]) });
const PHASE_ONE = WALL_PHASES.one, PHASE_TWO = WALL_PHASES.two;
const RELEASE_1492 = f(["wallTrowel", "wallMortar", "wallCourse", "wallPillbox", "wallRamp"]); // its first list of phase one (Load-Bearing's is inside its new one)
const BUILDS = f(["wallCourse", "wallPillbox", "wallRamp", "wallMortarBox", "wallHive", "wallDemo", "wallStage", "wallCaveIn"]);
// stones a move needs from its hod (a course as many as it lays, at least its least; a hurl one, none in Load-Bearing)
export const WALL_COST = f({ wallCourse: WALL.course.min, wallPillbox: 4, wallRamp: 3, wallHurl: 1, wallMortarBox: 2, wallHive: 3, wallDemo: 2, wallStage: 4, wallCaveIn: 8 });
const COST = WALL_COST;
// the structures a blow breaks only whole (else block by block); the traps a reload spends
const WHOLE = f(["pillbox", "mortarbox", "hive"]), SPENT = f(["demo", "stage", "cave"]);

// Where it turns up (wallFieldSpawns on the overworld; wallPlaceSpawns in a keep's floor, a Pentagon grand hall or an ordinary crossing):
// new ground in keep country (within `castleNear` sections of an Overland Castle) at `homePerThousand`, elsewhere in any biome at
// `perThousand`, from ring WALL.ring. Laid last of all the section's creatures and never beside another lesser beast or mid-boss, so no
// section another would claim changes hands. Its spot: open, level ground joined to at least `room` such tiles, `fromEdge` tiles in, its
// 5 × 5 open (`pad`), `clearOf` tiles from every object and creature.
// Where it turns up (wallFieldSpawns on the overworld; wallPlaceSpawns in a keep's floor, a Pentagon grand hall or an ordinary crossing).
// By the version a section was first seen at (its Atlas pin, wallVersion):
//   1 (release 1492): keep country (within `castleNear` sections of an Overland Castle) at `homePerThousand`, elsewhere `perThousand`;
//   2 (the rework: "it roams everywhere, more often around keeps and castles"): within `roam.castleNear` sections of a castle or
//     `roam.keepNear` of a great keep at `roam.home`, every other biome at `roam.away`.
// From ring WALL.ring. Laid last of all the section's creatures and never beside another lesser beast or mid-boss, so no section another
// would claim changes hands. Its spot: open, level ground joined to at least `room` such tiles, `fromEdge` tiles in, its 5 × 5 open
// (`pad`), `clearOf` tiles from every object and creature.
export const WALL_SPAWN = f({ version: 2, versions: f([1, 2]), key: "wallwright", perThousand: 10, homePerThousand: 110, castleNear: 1,
  roam: f({ home: 170, away: 24, castleNear: 2, keepNear: 1 }), fromEdge: 5, room: 80, pad: 2, clearOf: 2.5,
  avoid: /water|lava|abyss|void|chasm|canyon|river|pit|toxic|acid|mire|bog|slip|sea|ocean|ice|rail/i });
// The places a dungeon floor first generated from this version on may hold it (pinned on its history: `wallwright` the version or 0, with
// `wallPlace`), from ring WALL.ring: version 1 (release 1492) `v1`'s odds; version 2 (the rework) the kinds' own `perThousand` (keeps and
// halls more often). Its spot: reachable from the entry, `fromEntry` tiles off it, its 5 × 5 open floor (never a doorway, stair, chest,
// hazard or lethal tile), `clearOf` from every object, `apart` from every creature.
export const WALL_PLACES = f({ version: 2, stream: "wallwright-place:v1", keep: f({ perThousand: 220 }), hall: f({ perThousand: 200 }), crossing: f({ perThousand: 50 }),
  v1: f({ keep: 120, hall: 150, crossing: 40 }),
  fromEntry: 6, clearOf: 2.5, apart: 2.5, pad: 2, lethal: /lava|abyss|void|chasm|pit|water|acid|toxic|spike|trap/i });

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
// version 2 (the rework): more and larger structures (a Cave-In's ring), its charges (blasts) and room for the gunners' shots
export const WALL_CAPS = f({ works: 6, cells: 16, blocks: 24, bolts: 10, marks: 12, patches: 6, stones: 8, bursts: 10, blasts: 8 });
export const WALL_FX_VERSION = 2;
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshCell = () => ({ on: false, x: 0, y: 0, level: 0 });
const freshWork = () => ({ on: false, id: "", kind: "", n: 0, cells: pool(WALL_CAPS.cells, freshCell), sx: 1, sy: 0, t: 0, life: 0, next: 0, hp: 0, maxHp: 0, seq: 0, arm: 0, warn: 0, gx: 0, gy: 0, made: 0 });
const freshBolt = () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, dmg: 0, of: "", shot: false, r: 0 });
const freshMark = () => ({ on: false, kind: "", x: 0, y: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, warn: 0, total: 0, t: 0, life: 0, seq: 0 });
const freshStone = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, h: 0, t: 0, life: 0, big: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, life: 0 });
// a charge: `kind` "timed" | "prox" | "sticky" | "grenade" | "shell" | "stage" (a stage's block); at (x, y) (`stuck`: on her); `warn` s
// to go off once lit (`lit`), out of `total`; `r` its blast; `dmg` its blow; `work`/`ci` the block it is set in, if any (broken: disarmed);
// `t` its age, `air` s still falling (drawn as a stone in the air), `src` the move it is, `spare` never below this much of her health
const freshBlast = () => ({ on: false, kind: "", x: 0, y: 0, t: 0, warn: 0, total: 0, lit: false, r: 0, dmg: 0, work: "", ci: -1, stuck: false, air: 0, src: "", spare: 0, arm: 0, seq: 0 });
const poolOk = (a, n) => Array.isArray(a) && a.length === n;
function poolsOk(F) {
  return poolOk(F.works, WALL_CAPS.works) && F.works.every((q) => poolOk(q?.cells, WALL_CAPS.cells)) && poolOk(F.bolts, WALL_CAPS.bolts) && poolOk(F.marks, WALL_CAPS.marks)
    && poolOk(F.patches, WALL_CAPS.patches) && poolOk(F.stones, WALL_CAPS.stones) && poolOk(F.bursts, WALL_CAPS.bursts) && poolOk(F.blasts, WALL_CAPS.blasts);
}
// a version-1 record (release 1492) grows in place: its structures and their cells kept, every pool to its new size
function grow(a, n, make) { if (!Array.isArray(a)) a = []; while (a.length < n) a.push(make()); if (a.length > n) a.length = n; return a; }
function upgradeV1(F) {
  F.works = grow(F.works, WALL_CAPS.works, freshWork);
  for (const q of F.works) { q.cells = grow(q.cells, WALL_CAPS.cells, freshCell); for (const [k, v] of Object.entries({ arm: 0, warn: 0, gx: 0, gy: 0, made: 0 })) if (!Number.isFinite(q[k])) q[k] = v; }
  F.bolts = grow(F.bolts, WALL_CAPS.bolts, freshBolt); F.marks = grow(F.marks, WALL_CAPS.marks, freshMark); F.patches = grow(F.patches, WALL_CAPS.patches, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0 }));
  F.stones = grow(F.stones, WALL_CAPS.stones, freshStone); F.bursts = grow(F.bursts, WALL_CAPS.bursts, freshBurst); F.blasts = grow(F.blasts, WALL_CAPS.blasts, freshBlast); F.v = WALL_FX_VERSION;
}
export function wallPools(e) {
  const F = e.wallFx;
  if (F && F.v === 1 && Array.isArray(F.works) && F.works.every((q) => Array.isArray(q?.cells))) upgradeV1(F);
  if (F && F.v === WALL_FX_VERSION && poolsOk(F)) return F;
  e.wallFx = {
    v: WALL_FX_VERSION, clock: 0, seq: 0,
    // its structures: `kind` "course" | "pillbox" | "ramp" | "rubble" | "mortarbox" | "hive" | "demo" | "stage" | "cave", `cells` (x, y,
    // level: one or two blocks up), `n` how many cells it was built with; a pillbox's slit (a mortar box's tube) faces (sx, sy); `t` its
    // age, `life` how long it stands; `next` its next bolt, shell or worker; hp / maxHp its stand-in's; `arm` a trap's state (0 set, 1 lit,
    // 2 sprung) and `warn` its time left; (gx, gy) a Cave-In's floor centre; `made` the workers a box has let out
    works: pool(WALL_CAPS.works, freshWork),
    // a sentry's bolt or a gunner's shot (`shot`): from (x, y) at (vx, vy) tiles a second, hitting within `r`
    bolts: pool(WALL_CAPS.bolts, freshBolt),
    // a mark on the ground: "cell" (a block to come at x, y), "ring" (`r` round x, y: a gob of mortar, the drop's landing, a thrown block,
    // a shell, a grenade), "lane" (from x, y along ax, ay `len` tiles, `w` either side), "arc" (the trowel), "floor" (a trap's floor: `r`
    // a half-width, a square); `warn` s until it lands, `t` its age, `life` how long it is drawn
    marks: pool(WALL_CAPS.marks, freshMark),
    // wet mortar on the ground: `r` round (x, y) for `life` s
    patches: pool(WALL_CAPS.patches, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0 })),
    // a stone in the air (drawn only): from (x0, y0) to (x1, y1) over `life` s, `h` tiles high at its top; `big` a whole block
    stones: pool(WALL_CAPS.stones, freshStone),
    // drawn only: 0 dust, 1 a stone's crack, 2 mortar splash, 3 a blast, 4 a worker crumbling
    bursts: pool(WALL_CAPS.bursts, freshBurst),
    blasts: pool(WALL_CAPS.blasts, freshBlast),
  };
  return e.wallFx;
}
export function wallLive(e, k) { let n = 0; for (const q of e.wallFx?.[k] || []) if (q.on) n++; return n; }
const oldest = (list) => { let q = list[0]; for (const c of list) { if (!c.on) return c; if (c.t > q.t) q = c; } return q; };
function mark(e, kind, x, y, o) { const q = oldest(wallPools(e).marks); q.on = true; q.kind = kind; q.x = x; q.y = y; q.ax = o.ax ?? 1; q.ay = o.ay ?? 0; q.len = o.len || 0; q.w = o.w || 0; q.r = o.r || 0; q.warn = o.warn || 0; q.total = o.warn || 0; q.t = 0; q.life = o.life ?? (o.warn || 0) + .25; q.seq = o.seq || 0; return q; }
function burst(e, kind, x, y, r, life) { const q = oldest(wallPools(e).bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; return q; }
function stone(e, x0, y0, x1, y1, h, life, big = 0) { const q = oldest(wallPools(e).stones); q.on = true; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; q.h = h; q.t = 0; q.life = life; q.big = big; return q; }
// a charge set: lit at once (`warn` its fuse) unless a proximity charge (`arm` s to arm, then lit when she comes near)
function blast(e, kind, x, y, o) { const q = oldest(wallPools(e).blasts); Object.assign(q, { on: true, kind, x, y, t: 0, lit: kind !== "prox" && kind !== "stage", warn: o.warn || 0, total: o.warn || 0, r: o.r || 1, dmg: o.dmg || 0, work: o.work || "", ci: o.ci ?? -1, stuck: !!o.stuck, air: o.air || 0, src: o.src || "", spare: o.spare || 0, arm: o.arm || 0, seq: o.seq || 0 }); return q; }
function clearMarks(e, kind = null) { for (const q of wallPools(e).marks) if (q.on && (!kind || q.kind === kind)) q.on = false; }
// the blocks standing, all its structures together; the structures of a kind
export function wallBlocks(e) { let n = 0; for (const w of e.wallFx?.works || []) if (w.on) for (const c of w.cells) if (c.on) n++; return n; }
export function wallWorks(e, kind = null) { let n = 0; for (const w of e.wallFx?.works || []) if (w.on && (!kind || w.kind === kind)) n++; return n; }
export const cellsOn = (w) => { let n = 0; for (const c of w.cells) if (c.on) n++; return n; };
// the blocks a structure stands on its tiles, one record each (a ramp's two-high block is one cell at level 2)
export const wallBlockHp = (owner) => Math.max(1, Math.round((Number(owner?.maxHp) || 1) * WALL.block.share));

// ---------------------------------------------------------------- the pose contract's defaults; a reload's reset
export function wallPoseDefaults() { return { wallState: "walk", wallStep: 0, wallHod: WALL.hod.max, wallLift: 0, wallTrowel: 0, wallPhase: 1, wallBoulder: 0, wallT: 0, wallHodT: 0, wallWings: 0, wallCarry: 0 }; }
export function wallHeading(e) { const h = e.wallHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.wallHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.wallHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = wallHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = wallHeading(e), cur = Math.atan2(h.y, h.x), want = Math.atan2(y, x); let d = ((want - cur) % TAU + TAU * 1.5) % TAU - Math.PI; d = Math.max(-rate * dt, Math.min(rate * dt, d)); face(e, Math.cos(cur + d), Math.sin(cur + d)); }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; it is on its feet on the ground; its marks, bolts, mortar and stones in the
// air are gone. What it is stays: its phase, its hod and its structures (wallwright-hooks.ts wallRestore lays them again).
export function resetWallRuntime(e) {
  if (!isWall(e)) return e;
  const keep = { wallPhase: e.wallPhase === 2 ? 2 : 1, wallHod: Math.max(0, Math.min(WALL.hod.max, Math.round(Number(e.wallHod) || 0))), wallStep: Number.isFinite(e.wallStep) ? e.wallStep % 1e6 : 0 };
  if (e.wallPhase !== 2 && !Number.isFinite(e.wallHod)) keep.wallHod = WALL.hod.max;
  Object.assign(e, wallPoseDefaults(), keep);
  if (e.wallFx && !(Array.isArray(e.wallFx.works) && e.wallFx.works.every((q) => Array.isArray(q?.cells)))) e.wallFx = null; // an unknown record: no structures
  if (e.wallFx) { wallPools(e); for (const k of ["bolts", "marks", "patches", "stones", "bursts", "blasts"]) for (const q of e.wallFx[k] || []) q.on = false;
    for (const W of e.wallFx.works) if (W.on && SPENT.includes(W.kind)) { W.on = false; W.hp = 0; for (const c of W.cells) c.on = false; } } // its traps and charges are spent
  { const own = e.wallPhase === 2 ? PHASE_TWO : PHASE_ONE, list = Array.isArray(e.packAttacks) ? e.packAttacks.filter((id) => own.includes(id)) : [];
    e.packAttacks = !list.length || RELEASE_1492.every((id) => list.includes(id)) && !list.some((id) => !RELEASE_1492.includes(id)) ? [...own] : list; } // (a journey of release 1492 learns the rework's moves here)
  return e;
}

// ---------------------------------------------------------------- its power
export const wallEarly = (ring) => 1 + (WALL.early.hp - 1) * Math.max(0, 1 - Math.max(0, Number(ring) || 0) / WALL.early.until);
export const wallLate = (ring) => { const L = WALL.late, r = Math.max(0, Number(ring) || 0); return 1 + (L.hp - 1) * Math.max(0, Math.min(1, (r - L.from) / (L.to - L.from))); };
export function tuneWall(c, v = WALL.vitals, ring = WALL.early.until) {
  const P = WALL.profile, hp = Math.max(1, Math.round((Number(v?.hp) || 1) * wallEarly(ring) * wallLate(ring))), damage = Math.max(1, Math.round(Number(v?.damage) || 1));
  Object.assign(c, { wallwright: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1,
    speedMultiplier: (Number(c.speedMultiplier) || 1) * P.speed, packName: P.name, aggro: false, bodyRadius: WALL.body.hit, packAttacks: [...PHASE_ONE] });
  if (!c.wallState) Object.assign(c, wallPoseDefaults());
  return c;
}
export const wallDmg = (e, id) => wallDmgK(e, WALL_ATTACKS[id]?.damage ?? 1);
export const wallDmgK = (e, k) => Math.max(1, Math.ceil((Number(e.damage) || 1) * k * (Number(e.strikeScale) || 1)));
const movesOf = (e) => { const own = e.wallPhase === 2 ? PHASE_TWO : PHASE_ONE, list = Array.isArray(e.packAttacks) ? e.packAttacks.filter((id) => own.includes(id)) : null; return list && list.length ? list : own; };

// ---------------------------------------------------------------- the path check (pure)
// `grid`: { w, h, pass(x, y) } (whether she can walk tile (x, y) now; the hooks hand the map's own test). `her`, `foe`: tiles; `cells`: the
// tiles about to be closed; `exits`: the tiles that lead out (a door, a stair, the entry, a section's edge). A build is fine when, after it,
// she still reaches a way out she reached before, still reaches the Wallwright (a tile beside it), and keeps at least WALL.path.room tiles
// (or all she had). Two floods over at most WALL.path.cap tiles each, into one reused buffer.
const SCRATCH = { seen: new Uint8Array(0), queue: new Int32Array(0) };
function flood(grid, sx, sy, closed, stamp) {
  const W = grid.w, H = grid.h, N = Math.min(W * H, WALL.path.cap), S = SCRATCH;
  if (S.seen.length < W * H) { S.seen = new Uint8Array(W * H); S.queue = new Int32Array(W * H); } else S.seen.fill(0, 0, W * H);
  const shut = (x, y) => { for (const c of closed) if (c.x === x && c.y === y) return true; return false; };
  const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !shut(x, y) && grid.pass(x, y);
  if (!ok(sx, sy)) { // she may stand on a block or at its edge: start from the nearest walkable tile beside her
    let found = false; for (let r = 1; r <= 2 && !found; r++) for (let dy = -r; dy <= r && !found; dy++) for (let dx = -r; dx <= r && !found; dx++) if (ok(sx + dx, sy + dy)) { sx += dx; sy += dy; found = true; }
    if (!found) return 0; }
  let head = 0, tail = 0, n = 0; S.seen[sy * W + sx] = stamp; S.queue[tail++] = sy * W + sx;
  while (head < tail && n < N) { const i = S.queue[head++], x = i % W, y = (i - x) / W; n++;
    for (let k = 0; k < 4; k++) { const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0), j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || S.seen[j]) continue; if (!ok(nx, ny)) continue; S.seen[j] = stamp; S.queue[tail++] = j; } }
  return n;
}
const reached = (grid, x, y) => x >= 0 && y >= 0 && x < grid.w && y < grid.h && SCRATCH.seen[y * grid.w + x] === 1;
const nearReached = (grid, x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (reached(grid, x + dx, y + dy)) return true; return false; };
const NONE = f([]);
export function wallBuildOk(grid, her, foe, cells, exits = NONE) {
  if (!grid || !(grid.w > 0) || !(grid.h > 0) || typeof grid.pass !== "function") return { ok: false, why: "no-grid" };
  const hx = Math.floor(her.x), hy = Math.floor(her.y), fx = Math.round(foe.x), fy = Math.round(foe.y);
  for (const c of cells) if (c.x === hx && c.y === hy) return { ok: false, why: "under-her" };
  const before = flood(grid, hx, hy, NONE, 1); let exitBefore = false, foeBefore = false;
  for (const q of exits) if (reached(grid, q.x, q.y)) { exitBefore = true; break; }
  foeBefore = nearReached(grid, fx, fy, 1);
  const after = flood(grid, hx, hy, cells, 1); let exitAfter = false;
  for (const q of exits) if (reached(grid, q.x, q.y)) { exitAfter = true; break; }
  const foeAfter = nearReached(grid, fx, fy, 1);
  if (exitBefore && !exitAfter) return { ok: false, why: "exit", before, after };
  if (foeBefore && !foeAfter) return { ok: false, why: "foe", before, after };
  if (after < Math.min(before, WALL.path.room)) return { ok: false, why: "room", before, after };
  return { ok: true, why: "", before, after };
}

// ---------------------------------------------------------------- its builds (the cells it would lay; the world says what may be built)
// `w.wallCellOk(x, y, e)`: a tile it may build on (the hooks: floor, never lethal, a doorway, a stair, a chest or anyone's feet); `w.wallCanBuild(e,
// cells)`: the path check over the world (the hooks: wallBuildOk on the map). With neither (a bare test world) every open tile is fine.
const cellOk = (w, x, y, e) => typeof w.wallCellOk === "function" ? !!w.wallCellOk(x, y, e) : (!w.open || w.open(x, y - .5));
const CHECKS = { left: 0 }; // the path checks this move may still make (WALL.path.checks, set as a move begins)
const canBuild = (w, e, cells) => { if (typeof w.wallCanBuild !== "function") return true; if (CHECKS.left <= 0) return false; CHECKS.left--; return !!w.wallCanBuild(e, cells); };
const near = (cells, x, y) => cells.some((c) => c.x === x && c.y === y);
// a course's cells across her way: `n` blocks on the line through (cx, cy) along (vx, vy), legal ones only, kept in order
function courseCells(w, e, cx, cy, vx, vy, n) {
  const out = []; for (let k = 0; k < n; k++) { const t = k - (n - 1) / 2, x = Math.round(cx + vx * t), y = Math.round(cy + vy * t); if (near(out, x, y)) continue; if (cellOk(w, x, y, e)) out.push({ x, y, level: WALL.block.level }); }
  return out;
}
// trims a course from its ends (alternately, from a hashed end) until the path check passes; null when even the least fails
function trimmed(w, e, cells, seq) {
  const list = cells.slice(); let left = hashSeed(`${e.id}:wall-trim:${seq}`) % 2 === 0;
  while (list.length >= WALL.course.min) { if (canBuild(w, e, list)) return list; if (left) list.shift(); else list.pop(); left = !left; }
  return null;
}
function pillboxAt(w, e, x0, y0) { const out = []; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { if (!cellOk(w, x0 + dx, y0 + dy, e)) return null; out.push({ x: x0 + dx, y: y0 + dy, level: WALL.block.level }); } return out; }
function freeWork(e) { for (const q of wallPools(e).works) if (!q.on) return q; return null; }
// raises a structure: its record, its tiles (w.wallLay), its stand-in (w.spawnWallWork); false when the world refuses
function raise(e, w, kind, cells, life, sx = 1, sy = 0) {
  const W = freeWork(e); if (!W || !cells?.length) return null; const F = wallPools(e);
  W.on = true; W.id = `${e.id}:work:${(F.seq = (F.seq + 1) % 1e6)}`; W.kind = kind; W.n = cells.length; W.t = 0; W.life = life; W.sx = sx; W.sy = sy; W.seq = F.seq;
  W.next = WALL.pillbox.first; for (let i = 0; i < WALL_CAPS.cells; i++) { const c = W.cells[i], q = cells[i]; c.on = !!q; c.x = q?.x ?? 0; c.y = q?.y ?? 0; c.level = q?.level ?? 0; }
  W.arm = 0; W.warn = 0; W.made = 0; W.gx = 0; W.gy = 0; if (kind === "mortarbox") W.next = WALL.mortarBox.first; if (kind === "hive") W.next = WALL.hive.first;
  W.maxHp = W.hp = WHOLE.includes(kind) ? Math.max(1, Math.round((Number(e.maxHp) || 1) * WHOLE_SHARE[kind])) : wallBlockHp(e) * cells.length;
  w.wallLay?.(e, W); for (const c of W.cells) if (c.on) burst(e, 0, c.x, c.y, .6, .4);
  const proxy = w.spawnWallWork?.(e, W); if (proxy === null) { liftWork(e, w, W); return null; } // the field is full: no stand-in, no structure
  e.wallHod = Math.max(0, (Number(e.wallHod) || 0) - cells.length); return W;
}
const WHOLE_SHARE = f({ pillbox: WALL.pillbox.share, mortarbox: WALL.mortarBox.share, hive: WALL.hive.share });
// lifts one cell (its tile back as it was) or a whole structure
export function liftCell(e, w, W, c) { if (!c.on) return; c.on = false; w.wallLift?.(e, W, c); burst(e, 1, c.x, c.y, .55, .35); }
export function liftWork(e, w, W) { if (!W?.on) return; for (const c of W.cells) liftCell(e, w, W, c); W.on = false; W.hp = 0; }
// how much of its health a block of `e` is: the hp a structure's stand-in keeps for the cells it still has
export const workHpFor = (e, W) => WHOLE.includes(W.kind) ? (cellsOn(W) === W.n ? W.maxHp : 0) : wallBlockHp(e) * cellsOn(W);
export const wallWhole = (W) => WHOLE.includes(W?.kind);

// ---------------------------------------------------------------- its moves
const A = (id) => WALL_ATTACKS[id];
function hurt(e, w, n, id, opts = null) { return !!w.hurt?.(e, n, opts ? { ...opts, source: id } : { source: id }); }
function begin(e, s, w, id) {
  const p = w.player, M = A(id);
  s.attack = id; s.phase = "windup"; s.t = M.windup; s.seq = (Number(s.seq) || 0) + 1; s.state = "attack"; s.last = id; s.hitOnce = false; s.tele = null;
  s.cd = s.cd || {}; s.cd[id] = M.cooldown;
  const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; s.data = { aim: { x: dx / m, y: dy / m }, target: { x: p.x, y: p.y }, k: 0 };
  face(e, dx, dy); CHECKS.left = WALL.path.checks;
  if (START[id](e, s, w) === false) { endMove(e, s, gapOf(e) * .5); s.cd[id] = M.cooldown * .35; if (BUILDS.includes(id)) w.say?.(WALL.text.refused); return false; } // refused: the path check said no (or no room for it)
  w.moveSeen?.(e, id); return true;
}
function toPhase(s, phase, t) { s.phase = phase; s.t = t; }
function endMove(e, s, gap) {
  s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.tele = null; s.t = 0; s.gap = gap;
  e.wallTrowel = 0; e.wallBoulder = 0; e.wallWings = 0; e.wallCarry = 0; if (e.wallState !== "dazed") e.wallState = "walk"; e.wallLift = 0;
  clearMarks(e, "cell"); clearMarks(e, "lane"); clearMarks(e, "arc"); clearMarks(e, "drop");
}
const gapOf = (e) => e.wallPhase === 2 ? WALL.phase.gap : (Number(e.attackGap) || WALL.profile.attackGap);
const START = {
  wallTrowel(e, s, w) { const a = s.data.aim; e.wallState = "smack"; mark(e, "arc", e.x, e.y, { ax: a.x, ay: a.y, r: WALL.trowel.reach, w: WALL.trowel.half, warn: A("wallTrowel").windup, life: A("wallTrowel").windup + .2, seq: s.seq }); },
  wallMortar(e, s, w) {
    const M = WALL.mortar, p = w.player, d = s.data; e.wallState = "lob"; d.at = [];
    for (let i = 0; i < M.count; i++) { let x = p.x, y = p.y; if (i) { const a = frac(`${e.id}:wall-mortar:${s.seq}:${i}`) * TAU, r = M.spread * (.45 + .55 * frac(`${e.id}:wall-mortar-r:${s.seq}:${i}`)); x += Math.cos(a) * r; y += Math.sin(a) * r; }
      d.at.push({ x, y }); mark(e, "ring", x, y, { r: M.r, warn: A("wallMortar").windup + M.flight, life: A("wallMortar").windup + M.flight + .2, seq: s.seq }); }
  },
  wallCourse(e, s, w) {
    const C = WALL.course, p = w.player, a = s.data.aim, n = C.min + hashSeed(`${e.id}:wall-course:${s.seq}`) % (C.max - C.min + 1);
    if (wallBlocks(e) + C.min > WALL_CAPS.blocks || !freeWork(e) || (Number(e.wallHod) || 0) < C.min) return false;
    // across her way behind her; failing that (a ruin's wall, water) a little nearer or farther, or turned a little
    const most = Math.min(n, Number(e.wallHod) || 0, WALL_CAPS.blocks - wallBlocks(e)), base = Math.atan2(a.y, a.x); let ok = null;
    for (let i = 0; i < C.tries.length && !ok; i++) { const [b, turn] = C.tries[i], ang = base + turn, ux = Math.cos(ang), uy = Math.sin(ang);
      const cells = courseCells(w, e, p.x + ux * C.behind * b, p.y + uy * C.behind * b, -uy, ux, most); ok = cells.length >= C.min ? trimmed(w, e, cells, s.seq + i) : null; }
    if (!ok) return false;
    s.data.cells = ok; e.wallState = "build"; for (const c of ok) mark(e, "cell", c.x, c.y, { warn: A("wallCourse").windup, life: A("wallCourse").windup + .1, seq: s.seq });
  },
  wallPillbox(e, s, w) {
    const P = WALL.pillbox, p = w.player, a = s.data.aim;
    if (wallWorks(e, "pillbox") >= P.cap || wallBlocks(e) + 4 > WALL_CAPS.blocks || !freeWork(e) || (Number(e.wallHod) || 0) < 4) return false;
    const base = Math.atan2(-a.y, -a.x); // from her back toward it
    for (let i = 0; i < P.tries; i++) { const side = hashSeed(`${e.id}:wall-pill-side:${s.seq}:${i}`) % 2 ? 1 : -1, off = P.side[0] + frac(`${e.id}:wall-pill-a:${s.seq}:${i}`) * (P.side[1] - P.side[0]), d = P.dist[0] + frac(`${e.id}:wall-pill-d:${s.seq}:${i}`) * (P.dist[1] - P.dist[0]);
      const ang = base + side * off, x0 = Math.round(p.x + Math.cos(ang) * d - .5), y0 = Math.round(p.y + Math.sin(ang) * d - .5), cells = pillboxAt(w, e, x0, y0);
      if (!cells || cells.some((c) => hyp(c.x - e.x, c.y - e.y) < WALL.body.radius + .6) || !canBuild(w, e, cells)) continue;
      const cx = x0 + .5, cy = y0 + .5, sx = p.x - cx, sy = p.y - cy, m = hyp(sx, sy) || 1; s.data.cells = cells; s.data.slit = { x: sx / m, y: sy / m }; e.wallState = "build";
      for (const c of cells) mark(e, "cell", c.x, c.y, { warn: A("wallPillbox").windup, life: A("wallPillbox").windup + .1, seq: s.seq });
      return true; }
    return false;
  },
  wallRamp(e, s, w) {
    const a = s.data.aim; if (wallBlocks(e) + 2 > WALL_CAPS.blocks || !freeWork(e) || (Number(e.wallHod) || 0) < COST.wallRamp) return false;
    const r = WALL.body.radius + .4, ax = Math.round(e.x + a.x * r), ay = Math.round(e.y + a.y * r), bx = Math.round(e.x + a.x * (r + 1)), by = Math.round(e.y + a.y * (r + 1));
    if ((ax === bx && ay === by) || !cellOk(w, ax, ay, e) || !cellOk(w, bx, by, e)) return false;
    const cells = [{ x: ax, y: ay, level: 1 }, { x: bx, y: by, level: 2 }]; if (!canBuild(w, e, cells)) return false;
    s.data.cells = cells; s.data.from = { x: e.x, y: e.y }; e.wallState = "build"; for (const c of cells) mark(e, "cell", c.x, c.y, { warn: A("wallRamp").windup, life: A("wallRamp").windup + .1, seq: s.seq });
  },
  wallBoulder(e, s, w) {
    const B = WALL.boulder, d = s.data; e.wallState = "build"; d.pulled = 0;
    // it pulls blocks back off its structures, nearest first: a course's or ramp's one block at a time, a pillbox whole
    const F = wallPools(e); for (let guard = 0; guard < WALL_CAPS.blocks && d.pulled < B.pull; guard++) {
      let best = null, bc = null, bd = Infinity; for (const W of F.works) { if (!W.on) continue; for (const c of W.cells) { if (!c.on) continue; const dd = hyp(c.x - e.x, c.y - e.y); if (dd < bd) { bd = dd; best = W; bc = c; } } }
      if (!best) break;
      if (WHOLE.includes(best.kind)) { for (const c of best.cells) if (c.on) { stone(e, c.x, c.y, e.x, e.y, 1.2, A("wallBoulder").windup * .8); d.pulled++; } liftWork(e, w, best); }
      else { stone(e, bc.x, bc.y, e.x, e.y, 1.2, A("wallBoulder").windup * .8); liftCell(e, w, best, bc); d.pulled++; best.hp = workHpFor(e, best); if (!cellsOn(best)) liftWork(e, w, best); }
    }
    const a = d.aim; d.ux = a.x; d.uy = a.y; d.run = 0; d.stop = false; d.lane = mark(e, "lane", e.x, e.y, { ax: a.x, ay: a.y, len: B.max, w: B.width, warn: A("wallBoulder").windup, life: A("wallBoulder").windup + A("wallBoulder").active, seq: s.seq });
  },
  // ---- the rework
  wallHurl(e, s, w) { const p = w.player, d = s.data; e.wallState = "throw"; d.at = { x: p.x, y: p.y }; d.mark = mark(e, "ring", p.x, p.y, { r: WALL.hurl.r, warn: A("wallHurl").windup + WALL.hurl.flight, life: A("wallHurl").windup + WALL.hurl.flight + .2, seq: s.seq }); },
  wallMortarBox(e, s, w) { return placeBox(e, s, w, "mortarbox", WALL.mortarBox, 1); },
  wallHive(e, s, w) { return placeBox(e, s, w, "hive", WALL.hive, 2); },
  wallDemo(e, s, w) {
    const D = WALL.demo, p = w.player, n = D.min + hashSeed(`${e.id}:wall-demo:${s.seq}`) % (D.max - D.min + 1);
    if (wallBlocks(e) + D.min > WALL_CAPS.blocks || !freeWork(e) || freeBlasts(e) < D.min) return false;
    const out = [], base = frac(`${e.id}:wall-demo-a:${s.seq}`) * TAU;
    for (let i = 0; i < n * D.tries && out.length < n; i++) { const k = out.length, ang = base + k * TAU / n + (i - k) * .37, r = D.dist[0] + frac(`${e.id}:wall-demo-r:${s.seq}:${i}`) * (D.dist[1] - D.dist[0]);
      const x = Math.round(p.x + Math.cos(ang) * r), y = Math.round(p.y + Math.sin(ang) * r); if (near(out, x, y) || hyp(x - e.x, y - e.y) < WALL.body.radius + .6 || !cellOk(w, x, y, e)) continue; out.push({ x, y, level: D.level }); }
    while (out.length >= D.min && !canBuild(w, e, out)) out.pop();
    if (out.length < D.min) return false;
    s.data.cells = out; e.wallState = "build"; for (const c of out) mark(e, "cell", c.x, c.y, { warn: A("wallDemo").windup, life: A("wallDemo").windup + .1, seq: s.seq });
  },
  wallStage(e, s, w) {
    const T = WALL.stage, p = w.player, a = s.data.aim; if (wallBlocks(e) + T.len * T.depth > WALL_CAPS.blocks || !freeWork(e) || freeBlasts(e) < 1) return false;
    // across her way behind her (as a course), `depth` deep along her way
    for (const [b, turn] of WALL.course.tries) { const ang = Math.atan2(a.y, a.x) + turn, ux = Math.cos(ang), uy = Math.sin(ang), cells = [];
      for (let r = 0; r < T.depth; r++) for (let k = 0; k < T.len; k++) { const t = k - (T.len - 1) / 2, x = Math.round(p.x + ux * (T.behind * b + r) - uy * t), y = Math.round(p.y + uy * (T.behind * b + r) + ux * t);
        if (!near(cells, x, y) && cellOk(w, x, y, e)) cells.push({ x, y, level: T.level }); }
      if (cells.length < T.len || !canBuild(w, e, cells)) continue;
      s.data.cells = cells; e.wallState = "build"; for (const c of cells) mark(e, "cell", c.x, c.y, { warn: A("wallStage").windup, life: A("wallStage").windup + .1, seq: s.seq }); return true; }
    return false;
  },
  wallCaveIn(e, s, w) {
    const C = WALL.cave, p = w.player, hx = Math.floor(p.x + .5), hy = Math.floor(p.y + .75), h = C.half; if (!freeWork(e) || wallBlocks(e) + C.min > WALL_CAPS.blocks) return false;
    // the ring round her 3 × 3 floor; its gap in the middle of the side away from the Wallwright (she runs from it, not into it)
    const gx = Math.abs(p.x - e.x) >= Math.abs(p.y - e.y) ? Math.sign(p.x - e.x) || 1 : 0, gy = gx ? 0 : Math.sign(p.y - e.y) || 1, cells = [];
    for (let dy = -h; dy <= h; dy++) for (let dx = -h; dx <= h; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== h) continue; if (dx === gx * h && dy === gy * h) continue; const x = hx + dx, y = hy + dy; if (cellOk(w, x, y, e)) cells.push({ x, y, level: C.level }); }
    if (cells.length < C.min || cells.length > WALL_CAPS.cells || wallBlocks(e) + cells.length > WALL_CAPS.blocks || !canBuild(w, e, cells)) return false;
    s.data.cells = cells; s.data.floor = { x: hx, y: hy }; e.wallState = "build"; for (const c of cells) mark(e, "cell", c.x, c.y, { warn: A("wallCaveIn").windup, life: A("wallCaveIn").windup + .1, seq: s.seq });
    w.say?.(WALL.text.cave);
  },
  wallRush(e, s, w) { const R = WALL.rush, d = s.data, a = d.aim; e.wallState = "rush"; d.ux = a.x; d.uy = a.y; d.run = 0; d.stop = false; d.lane = mark(e, "lane", e.x, e.y, { ax: a.x, ay: a.y, len: R.max, w: R.width, warn: A("wallRush").windup, life: A("wallRush").windup + A("wallRush").active, seq: s.seq }); },
  wallFlight(e, s, w) {
    const L = WALL.flight, p = w.player, d = s.data, a = d.aim, dist = hyp(p.x - e.x, p.y - e.y), len = Math.min(L.max, dist + L.over); if (freeBlasts(e) < L.drops.length) return false;
    // its landing: the lane's end, drawn back until it is open ground (else no flight)
    let end = null; for (let k = len; k >= dist; k -= .5) { const x = e.x + a.x * k, y = e.y + a.y * k; if (!w.open || w.open(x, y)) { end = { x, y, len: k }; break; } }
    if (!end) return false;
    d.from = { x: e.x, y: e.y }; d.end = end; d.dropped = 0; d.hit = false; e.wallState = "build"; w.say?.(WALL.text.flight);
    d.lane = mark(e, "lane", e.x, e.y, { ax: a.x, ay: a.y, len: end.len, w: L.width, warn: A("wallFlight").windup, life: A("wallFlight").windup + A("wallFlight").active, seq: s.seq });
    d.drops = L.drops.map((k) => ({ x: e.x + a.x * end.len * k, y: e.y + a.y * end.len * k }));
    for (const q of d.drops) mark(e, "ring", q.x, q.y, { r: L.grenade.r, warn: A("wallFlight").windup + end.len / L.speed + L.grenade.fall + L.grenade.fuse, life: A("wallFlight").windup + A("wallFlight").active + .4, seq: s.seq });
  },
  wallSticky(e, s, w) { const p = w.player, d = s.data; if (freeBlasts(e) < 1) return false; e.wallState = "throw"; d.at = { x: p.x, y: p.y }; d.mark = mark(e, "ring", p.x, p.y, { r: WALL.sticky.r, warn: A("wallSticky").windup + WALL.sticky.flight, life: A("wallSticky").windup + WALL.sticky.flight + .15, seq: s.seq }); w.say?.(WALL.text.sticky); },
};
// a box (a mortar box, a barracks box): `cells` 1 × `n`, off to her side, `dist` tiles from her; refused past its kind's cap
function placeBox(e, s, w, kind, T, n) {
  const p = w.player, a = s.data.aim; if (wallWorks(e, kind) >= T.cap || wallBlocks(e) + n > WALL_CAPS.blocks || !freeWork(e)) return false;
  for (let i = 0; i < T.tries; i++) { const ang = Math.atan2(-a.y, -a.x) + (hashSeed(`${e.id}:wall-box:${kind}:${s.seq}:${i}`) % 2 ? 1 : -1) * (.8 + frac(`${e.id}:wall-box-a:${s.seq}:${i}`) * 1.4), d = T.dist[0] + frac(`${e.id}:wall-box-d:${s.seq}:${i}`) * (T.dist[1] - T.dist[0]);
    const x0 = Math.round(p.x + Math.cos(ang) * d), y0 = Math.round(p.y + Math.sin(ang) * d), cells = [];
    for (let k = 0; k < n; k++) { if (!cellOk(w, x0 + k, y0, e)) break; cells.push({ x: x0 + k, y: y0, level: WALL.block.level }); }
    if (cells.length < n || cells.some((c) => hyp(c.x - e.x, c.y - e.y) < WALL.body.radius + .6) || !canBuild(w, e, cells)) continue;
    const sx = p.x - x0, sy = p.y - y0, m = hyp(sx, sy) || 1; s.data.cells = cells; s.data.slit = { x: sx / m, y: sy / m }; e.wallState = "build";
    for (const c of cells) mark(e, "cell", c.x, c.y, { warn: A(kind === "hive" ? "wallHive" : "wallMortarBox").windup, life: A(kind === "hive" ? "wallHive" : "wallMortarBox").windup + .1, seq: s.seq });
    return true; }
  return false;
}
const freeBlasts = (e) => { let n = 0; for (const q of wallPools(e).blasts) if (!q.on) n++; return n; };
const RUN = {
  wallTrowel(e, s, w) {
    const T = WALL.trowel, p = w.player, M = A("wallTrowel");
    if (s.phase === "windup") { e.wallTrowel = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.wallTrowel = 0; toPhase(s, "active", M.active);
      const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy), h = wallHeading(e), cos = d > 1e-6 ? (dx * h.x + dy * h.y) / d : 1;
      if (p.hp > 0 && d <= T.reach + .2 && (d < WALL.body.hit + .2 || cos >= Math.cos(T.half))) { if (hurt(e, w, wallDmg(e, "wallTrowel"), "wallTrowel", { jumpable: false })) { w.push?.(e, T.push, T.reach + 1); burst(e, 0, p.x, p.y, .6, .3); w.shake?.(.1, .15); } }
      clearMarks(e, "arc"); burst(e, 0, e.x + h.x * 1.4, e.y + h.y * 1.4, .7, .35); } return; }
    if (s.phase === "active") { if (s.t <= 0) toPhase(s, "recover", M.recover); return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  wallMortar(e, s, w) {
    const M = WALL.mortar, p = w.player, A0 = A("wallMortar"), d = s.data, F = wallPools(e);
    if (s.phase === "windup") { e.wallTrowel = Math.min(1, 1 - s.t / A0.windup) * .7; if (s.t <= 0) { for (const q of d.at) stone(e, e.x, e.y, q.x, q.y, 2.2, M.flight); toPhase(s, "active", A0.active); } return; }
    if (s.phase === "active") { d.k += w.dt; e.wallTrowel = Math.max(0, .7 - d.k * 3);
      if (!d.landed && d.k >= M.flight) { d.landed = true; let hit = false;
        for (const q of d.at) { burst(e, 2, q.x, q.y, M.r, .45); const P = oldest(F.patches); P.on = true; P.x = q.x; P.y = q.y; P.r = M.patch.r; P.t = 0; P.life = M.patch.life;
          if (!hit && p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= M.r + .15) { hit = true; if (hurt(e, w, wallDmg(e, "wallMortar"), "wallMortar", { jumpable: false })) w.slow?.(M.slow, M.slowFor); } }
        clearMarks(e, "ring"); }
      if (s.t <= 0) toPhase(s, "recover", A0.recover); return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  wallCourse(e, s, w) { build(e, s, w, "wallCourse", "course", WALL.block.life); },
  wallMortarBox(e, s, w) { build(e, s, w, "wallMortarBox", "mortarbox", WALL.mortarBox.life); },
  wallHive(e, s, w) { build(e, s, w, "wallHive", "hive", WALL.hive.life); },
  wallDemo(e, s, w) { build(e, s, w, "wallDemo", "demo", WALL.demo.life); },
  wallStage(e, s, w) { build(e, s, w, "wallStage", "stage", WALL.stage.life); },
  wallCaveIn(e, s, w) { build(e, s, w, "wallCaveIn", "cave", WALL.cave.warn + .6); },
  wallHurl(e, s, w) {
    const H = WALL.hurl, M = A("wallHurl"), d = s.data, p = w.player;
    if (s.phase === "windup") { e.wallCarry = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.wallCarry = 0; stone(e, e.x, e.y - .4, d.at.x, d.at.y, H.h, H.flight, 1); if (e.wallPhase !== 2) e.wallHod = Math.max(0, (Number(e.wallHod) || 0) - COST.wallHurl); d.k = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") { d.k += w.dt;
      if (!d.landed && d.k >= H.flight) { d.landed = true; if (d.mark) d.mark.on = false; burst(e, 1, d.at.x, d.at.y, H.r, .45); w.shake?.(.1, .16);
        if (p.hp > 0 && hyp(p.x - d.at.x, p.y - d.at.y) <= H.r + .15) hurt(e, w, wallDmg(e, "wallHurl"), "wallHurl", { jumpable: false });
        // it lands as rubble, one high, where a block may stand and the way stays open
        const x = Math.round(d.at.x), y = Math.round(d.at.y), cell = [{ x, y, level: H.rubble.level }]; CHECKS.left = 2;
        if (freeWork(e) && wallBlocks(e) < WALL_CAPS.blocks && cellOk(w, x, y, e) && canBuild(w, e, cell)) raise(e, w, "rubble", cell, H.rubble.life); }
      if (s.t <= 0) toPhase(s, "recover", M.recover); return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  wallRush(e, s, w) { charge(e, s, w, "wallRush", WALL.rush); },
  wallFlight(e, s, w) {
    const L = WALL.flight, M = A("wallFlight"), d = s.data, p = w.player;
    if (s.phase === "windup") { e.wallWings = Math.min(1, 1 - s.t / M.windup); e.wallLift = Math.max(0, (e.wallWings - .6) * 2) * .6; if (s.t <= 0) { e.wallState = "fly"; d.k = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") {
      d.k += w.dt; const run = Math.min(d.end.len, d.k * L.speed * (Number(e.speedMultiplier) || 1)), u = d.end.len > 0 ? run / d.end.len : 1, ux = (d.end.x - d.from.x) / (d.end.len || 1), uy = (d.end.y - d.from.y) / (d.end.len || 1);
      e.x = d.from.x + ux * run; e.y = d.from.y + uy * run; e.wallLift = L.lift * Math.sin(Math.PI * Math.min(1, u * 1.15)) + .4 * (1 - u); e.wallWings = 1; e.wallStep = (Number(e.wallStep) || 0) + w.dt * 6;
      if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= WALL.body.hit + L.hit) { d.hit = true; if (hurt(e, w, wallDmg(e, "wallFlight"), "wallFlight", { jumpable: false })) { burst(e, 0, p.x, p.y, .6, .3); w.shake?.(.1, .15); } }
      while (d.dropped < d.drops.length && u >= L.drops[d.dropped] - 1e-6) { const q = d.drops[d.dropped++]; stone(e, e.x, e.y, q.x, q.y, .6, L.grenade.fall); blast(e, "grenade", q.x, q.y, { warn: L.grenade.fall + L.grenade.fuse, air: L.grenade.fall, r: L.grenade.r, dmg: wallDmgK(e, L.grenade.dmg), src: "wallGrenade", seq: s.seq }); }
      if (u >= 1) { e.wallLift = 0; e.wallWings = 0; e.wallState = "walk"; settle(e, w, d.from); clearMarks(e, "lane"); burst(e, 0, e.x, e.y, 1.1, .45); w.shake?.(.12, .2); toPhase(s, "recover", M.recover); }
      return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  wallSticky(e, s, w) {
    const K = WALL.sticky, M = A("wallSticky"), d = s.data, p = w.player;
    if (s.phase === "windup") { e.wallCarry = Math.min(1, 1 - s.t / M.windup) * .6; if (s.t <= 0) { e.wallCarry = 0; stone(e, e.x, e.y - .4, d.at.x, d.at.y, 1.8, K.flight); d.k = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") { d.k += w.dt;
      if (!d.landed && d.k >= K.flight) { d.landed = true; if (d.mark) d.mark.on = false; const on = p.hp > 0 && hyp(p.x - d.at.x, p.y - d.at.y) <= K.r + .1;
        blast(e, "sticky", on ? p.x : d.at.x, on ? p.y : d.at.y, { warn: K.fuse, r: K.blast, dmg: wallDmg(e, "wallSticky"), stuck: on, src: "wallSticky", spare: K.spare, seq: s.seq }); if (on) w.say?.(WALL.text.stuck); burst(e, 2, d.at.x, d.at.y, .5, .3); }
      if (s.t <= 0) toPhase(s, "recover", M.recover); return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  wallPillbox(e, s, w) { build(e, s, w, "wallPillbox", "pillbox", WALL.pillbox.life); },
  wallRamp(e, s, w) {
    const R = WALL.ramp, M = A("wallRamp"), d = s.data, p = w.player;
    if (s.phase === "windup") { e.wallTrowel = Math.min(1, 1 - s.t / M.windup);
      if (s.t <= 0) { CHECKS.left = WALL.path.checks; const ok = d.cells.every((c) => cellOk(w, c.x, c.y, e)) && canBuild(w, e, d.cells), W = ok ? raise(e, w, "ramp", d.cells, WALL.block.life) : null;
        clearMarks(e, "cell"); if (!W) { endMove(e, s, gapOf(e) * .5); w.say?.(WALL.text.refused); return; }
        w.say?.(WALL.text.ramp); d.k = 0; d.top = { x: d.cells[1].x, y: d.cells[1].y }; e.wallState = "climb"; toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") {
      d.k += w.dt; const k = d.k;
      if (k <= R.climb) { const u = k / R.climb; e.x = d.from.x + (d.top.x - d.from.x) * u; e.y = d.from.y + (d.top.y - d.from.y) * u; e.wallLift = 2 * u; e.wallStep = (Number(e.wallStep) || 0) + w.dt * 2; return; }
      if (!d.marked) { d.marked = true; e.wallLift = 2; { const lx = p.x - e.x, ly = p.y - e.y, lm = hyp(lx, ly) || 1, back = Math.min(R.back, lm * .5); d.land = { x: p.x - lx / lm * back, y: p.y - ly / lm * back }; } d.lift = { x: e.x, y: e.y }; face(e, p.x - e.x, p.y - e.y); mark(e, "drop", d.land.x, d.land.y, { r: R.r, warn: R.mark + R.leap, life: R.mark + R.leap + .15, seq: s.seq }); }
      if (k <= R.climb + R.mark) return;
      const u = Math.min(1, (k - R.climb - R.mark) / R.leap); e.wallState = "air"; e.x = d.lift.x + (d.land.x - d.lift.x) * u; e.y = d.lift.y + (d.land.y - d.lift.y) * u; e.wallLift = 2 * (1 - u) + 2.2 * Math.sin(Math.PI * u);
      if (u >= 1 && !d.fell) { d.fell = true; e.wallLift = 0; e.wallState = "walk"; settle(e, w, d.top);
        if (p.hp > 0 && hyp(p.x - d.land.x, p.y - d.land.y) <= R.r + .2) hurt(e, w, wallDmg(e, "wallRamp"), "wallRamp", { jumpable: false });
        burst(e, 0, d.land.x, d.land.y, R.r, .5); w.shake?.(.16, .25); clearMarks(e, "drop"); toPhase(s, "recover", M.recover); }
      return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
  wallBoulder(e, s, w) { charge(e, s, w, "wallBoulder", WALL.boulder); },
};
// a charge down its lane (Boulder Charge with its boulder, Hod Rush head down): the lane tracks her until `T.lock` s before it goes; into
// a wall or a block it stops dazed (a block it hits breaks)
function charge(e, s, w, id, T) {
  const M = A(id), d = s.data, p = w.player, boulder = id === "wallBoulder";
  if (s.phase === "windup") { if (boulder) e.wallBoulder = Math.min(1, 1 - s.t / M.windup); else e.wallTrowel = Math.min(1, 1 - s.t / M.windup) * .3;
    if (s.t > T.lock) { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; d.ux = dx / m; d.uy = dy / m; face(e, d.ux, d.uy); if (d.lane?.on) { d.lane.x = e.x; d.lane.y = e.y; d.lane.ax = d.ux; d.lane.ay = d.uy; } }
    if (s.t <= 0) { if (boulder) e.wallBoulder = 1; e.wallTrowel = 0; e.wallState = boulder ? "charge" : "rush"; toPhase(s, "active", M.active); } return; }
  if (s.phase === "active") {
    let left = T.speed * (Number(e.speedMultiplier) || 1) * w.dt;
    while (left > 1e-6 && !d.stop) { const step = Math.min(WALL.boulder.step, left); left -= step;
      const nx = e.x + d.ux * (WALL.body.probe + step), ny = e.y + d.uy * (WALL.body.probe + step), blockAt = workAt(e, Math.round(nx), Math.round(ny));
      if (blockAt || !(w.open ? w.open(nx, ny) : true) || !w.move(e, d.ux * step, d.uy * step)) { daze(e, s, w, blockAt, boulder ? WALL.text.dazed : WALL.text.rushDazed); return; }
      d.run += step; e.wallStep = (Number(e.wallStep) || 0) + step;
      if (!s.hitOnce && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= WALL.body.hit + T.hit) { s.hitOnce = true; if (hurt(e, w, wallDmg(e, id), id, { jumpable: false })) { w.push?.(e, T.push, WALL.body.hit + T.hit + 1); burst(e, 1, p.x, p.y, .7, .3); w.shake?.(.14, .2); } }
      if (d.run >= T.max) d.stop = true; }
    if (d.stop || s.t <= 0) { clearMarks(e, "lane"); e.wallBoulder = 0; e.wallState = "walk"; burst(e, 1, e.x, e.y, 1, .4); toPhase(s, "recover", M.recover); }
    return; }
  if (s.t <= 0) endMove(e, s, gapOf(e));
}
// a build's windup ends: the marked cells are checked again (she may have stepped onto one, or the way may have changed) and laid, or refused
const NEED = f({ pillbox: 4, hive: 2, mortarbox: 1, cave: WALL.cave.min, demo: WALL.demo.min, stage: WALL.stage.len, course: WALL.course.min });
const SAID = f({ course: "course", pillbox: "pillbox", mortarbox: "mortarBox", hive: "hive", demo: "demo", stage: "stage", cave: "caveLean" });
function build(e, s, w, id, kind, life) {
  const M = A(id), d = s.data;
  if (s.phase === "windup") { e.wallTrowel = Math.min(1, 1 - s.t / M.windup);
    if (s.t <= 0) { CHECKS.left = WALL.path.checks; let cells = d.cells.filter((c) => cellOk(w, c.x, c.y, e));
      if (WHOLE.includes(kind) && cells.length < d.cells.length) cells = null; // a box stands whole or not at all
      else if (cells.length < NEED[kind]) cells = null;
      else if (kind === "course") cells = trimmed(w, e, cells, s.seq + 1);
      else if (!canBuild(w, e, cells)) cells = null;
      const W = cells ? raise(e, w, kind, cells, life, d.slit?.x ?? 1, d.slit?.y ?? 0) : null; clearMarks(e, "cell");
      if (!W) { w.say?.(WALL.text.refused); endMove(e, s, gapOf(e) * .5); return; }
      w.say?.(WALL.text[SAID[kind]]); w.shake?.(.08, .14); toPhase(s, "active", M.active);
      if (kind === "demo") { const D = WALL.demo; W.cells.forEach((c, i) => { if (!c.on) return; const timed = (i + hashSeed(`${e.id}:wall-fuse:${s.seq}`)) % 2 === 0;
        blast(e, timed ? "timed" : "prox", c.x, c.y, { warn: timed ? D.timed.fuse : D.prox.warn, arm: D.prox.arm, r: D.r, dmg: wallDmg(e, "wallDemo"), work: W.id, ci: i, src: "wallDemo", seq: s.seq }); }); }
      if (kind === "cave") { W.arm = 1; W.warn = WALL.cave.warn; W.gx = d.floor.x; W.gy = d.floor.y; mark(e, "floor", d.floor.x, d.floor.y, { r: WALL.cave.half - 1, warn: WALL.cave.warn, life: WALL.cave.warn + .2, seq: s.seq }); }
    }
    return; }
  if (s.phase === "active") { e.wallTrowel = Math.max(0, s.t / M.active); if (s.t <= 0) toPhase(s, "recover", M.recover); return; }
  if (s.t <= 0) endMove(e, s, gapOf(e));
}
// its own block at a tile, if any (its structure and cell)
function workAt(e, x, y) { for (const W of e.wallFx?.works || []) if (W.on) for (const c of W.cells) if (c.on && c.x === x && c.y === y) return { W, c }; return null; }
// the boulder bursts on stone: a block it hit breaks; it reels, dazed
function daze(e, s, w, hit, said = WALL.text.dazed) {
  if (hit) { liftCell(e, w, hit.W, hit.c); hit.W.hp = workHpFor(e, hit.W); if (!cellsOn(hit.W) || WHOLE.includes(hit.W.kind)) liftWork(e, w, hit.W); }
  burst(e, 1, e.x + (s.data?.ux || 0), e.y + (s.data?.uy || 0), 1.2, .5); w.shake?.(.18, .3); w.say?.(said);
  clearMarks(e, "lane"); s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.t = 0; s.gap = 0; e.wallBoulder = 0; e.wallState = "dazed"; e.wallT = WALL.boulder.daze;
}
// it comes down off its ramp: where it landed if that is open ground, else back at the ramp's foot
function settle(e, w, top) { if (!w.open || w.open(e.x, e.y)) return; for (let r = .5; r <= 2.5; r += .5) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r; if (w.open(x, y)) { e.x = x; e.y = y; return; } } e.x = top.x - (wallHeading(e).x || 0) * 2; e.y = top.y - (wallHeading(e).y || 0) * 2; }

// ---------------------------------------------------------------- the pools each frame
function tickPools(e, w, F) {
  const dt = w.dt, p = w.player;
  for (const q of F.marks) if (q.on) { q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) if (q.on) { q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.stones) if (q.on) { q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.patches) if (q.on) { q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= q.r) w.slow?.(WALL.mortar.patch.slow, .25); }
  for (const q of F.bolts) { if (!q.on) continue; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.t >= q.life || workAt(e, Math.floor(q.x + .5), Math.floor(q.y + .5)) || (w.shotBlocked ? w.shotBlocked(q.x + .5, q.y + .5) : w.open ? !w.open(q.x, q.y - .5) : false)) { q.on = false; burst(e, 1, q.x, q.y, .3, .2); continue; }
    if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= (q.r || WALL.pillbox.bolt.r)) { q.on = false; if (hurt(e, w, q.dmg, q.shot ? "wallMiteShot" : "wallPillbox", { jumpable: false })) burst(e, 1, q.x, q.y, .35, .25); } }
  for (const q of F.blasts) if (q.on) tickBlast(e, w, F, q, dt);
  for (const W of F.works) { if (!W.on) continue; W.t += dt; if (W.kind === "stage") stageTick(e, w, W, dt); else if (W.kind === "cave") caveTick(e, w, W, dt); if (W.on && W.t >= W.life) { if (W.kind === "stage" && W.arm === 0) { for (const c of W.cells) if (c.on) burst(e, 0, c.x, c.y, .5, .4); } liftWork(e, w, W); } }
}
// she stands on a structure's block (her foot tile)
const onWork = (W, p) => { const x = Math.floor(p.x + .5), y = Math.floor(p.y + .75); for (const c of W.cells) if (c.on && c.x === x && c.y === y) return true; return false; };
const workById = (F, id) => { for (const W of F.works) if (W.on && W.id === id) return W; return null; };
// a charge's frame: a proximity charge arms, then lights when she comes near; a sticky one rides on her; at the end of its fuse it goes
// off, `r` round (on her, a sticky one always reaches her). A charge set in a block is disarmed when the block is broken first.
function tickBlast(e, w, F, q, dt) {
  const p = w.player; q.t += dt; if (q.air > 0) q.air = Math.max(0, q.air - dt);
  let W = null; if (q.work) { W = workById(F, q.work); const c = W?.cells[q.ci]; if (!W || !c?.on) { q.on = false; burst(e, 0, q.x, q.y, .5, .35); return; } } // broken: disarmed (a puff)
  if (q.stuck) { if (p.hp > 0) { q.x = p.x; q.y = p.y; } else q.stuck = false; }
  if (!q.lit) { if (q.kind === "prox" && q.t >= q.arm && p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= WALL.demo.prox.trip) { q.lit = true; q.warn = q.total = WALL.demo.prox.warn; }
    else if (W && W.t >= W.life - WALL.demo.prox.warn) { q.lit = true; q.warn = q.total = Math.max(.2, W.life - W.t); } // its row's time is up: it goes off where it stands
    return; }
  q.warn -= dt; if (q.warn > 0) return;
  q.on = false; burst(e, 3, q.x, q.y, q.r, .55); w.shake?.(.14, .22);
  if (p.hp > 0 && (q.stuck || hyp(p.x - q.x, p.y - q.y) <= q.r + .1) && hurt(e, w, q.dmg, q.src || "wallDemo", { jumpable: false }) && q.spare > 0 && p.hp < q.spare) p.hp = q.spare; // a sticky charge never kills
  if (W) { const c = W.cells[q.ci]; liftCell(e, w, W, c); W.hp = workHpFor(e, W); if (!cellsOn(W)) liftWork(e, w, W); }
}
// False Floor: she on it lights it; `warn` s of sparks; then it blows out under her (fall damage, if she is still on it)
function stageTick(e, w, W, dt) {
  const p = w.player, T = WALL.stage;
  if (W.arm === 0) { if (p.hp > 0 && onWork(W, p)) { W.arm = 1; W.warn = T.warn; w.say?.(WALL.text.stageLit); for (const c of W.cells) if (c.on) mark(e, "cell", c.x, c.y, { warn: T.warn, life: T.warn + .1, seq: W.seq }); } return; }
  if (W.arm !== 1) return; W.warn -= dt; if (W.warn > 0) return;
  W.arm = 2; const hit = p.hp > 0 && onWork(W, p); for (const c of W.cells) if (c.on) burst(e, 3, c.x, c.y, .8, .5); w.shake?.(.16, .26);
  liftWork(e, w, W); if (hit) hurt(e, w, wallDmg(e, "wallStage"), "wallStage", { jumpable: false });
}
// Cave-In: the walls lean in `warn` s (its floor marked), then come down on the floor inside
function caveTick(e, w, W, dt) {
  const p = w.player; if (W.arm !== 1) return; W.warn -= dt; if (W.warn > 0) return;
  W.arm = 2; const fx = Math.floor(p.x + .5), fy = Math.floor(p.y + .75), h = WALL.cave.half - 1, inside = p.hp > 0 && Math.abs(fx - W.gx) <= h && Math.abs(fy - W.gy) <= h;
  for (const c of W.cells) if (c.on) { burst(e, 1, c.x, c.y, .7, .45); stone(e, c.x, c.y, (c.x + W.gx) / 2, (c.y + W.gy) / 2, .8, .3); }
  burst(e, 0, W.gx, W.gy, 1.8, .6); w.shake?.(.2, .3); clearMarks(e, "floor"); liftWork(e, w, W);
  if (inside) { if (hurt(e, w, wallDmg(e, "wallCaveIn"), "wallCaveIn", { jumpable: false })) w.slow?.(WALL.mortar.slow, 1); }
}

// ---------------------------------------------------------------- Load-Bearing
function loadBearing(e, s, w) {
  e.wallPhase = 2; e.wallHod = 0; e.packAttacks = [...PHASE_TWO]; e.speedMultiplier = (Number(e.speedMultiplier) || 1) * WALL.phase.speed;
  for (let i = 0; i < 4; i++) { const a = frac(`${e.id}:wall-spill:${i}`) * TAU; stone(e, e.x, e.y, e.x + Math.cos(a) * 1.6, e.y + Math.sin(a) * 1.6, 1.4, .6); }
  burst(e, 0, e.x, e.y, 1.6, .6); w.shake?.(.14, .3); w.say?.(WALL.text.phase);
  if (s.attack && BUILDS.includes(s.attack)) endMove(e, s, .6); s.cd = s.cd || {}; s.cd.wallBoulder = 0;
}

// ---------------------------------------------------------------- its frame (monster-pack.ts updatePackMonster hands it every frame)
// Everything is its own: it returns true, so the pack's own brain never moves it. Its stand-ins have their own frame (worksFrame).
export function wallFrame(e, s, w) {
  if (isWallWork(e)) return worksFrame(e, s, w);
  if (isWallMite(e)) return wallMiteFrame(e, s, w);
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const F = wallPools(e), p = w.player; F.clock += dt; if (!e.wallState) Object.assign(e, wallPoseDefaults());
  tickPools(e, w, F);
  if (e.dead) { if (s.attack) endMove(e, s, 0); for (const W of F.works) liftWork(e, w, W); for (const k of ["bolts", "marks", "patches", "stones", "blasts"]) for (const q of F[k]) q.on = false; e.wallLift = 0; e.wallWings = 0; return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a mason never flinches: its daze is its stagger
  s.cd = s.cd || {}; for (const id in s.cd) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - dt);
  s.gap = Math.max(0, (Number(s.gap) || 0) - dt);
  const airborne = (s.attack === "wallRamp" || s.attack === "wallFlight") && s.phase === "active";
  if (e.wallPhase !== 2 && e.hp > 0 && e.maxHp > 0 && e.hp <= e.maxHp * WALL.phase.at && !airborne) loadBearing(e, s, w);
  if (e.wallPhase !== 2 && (Number(e.wallHod) || 0) < WALL.hod.max) { e.wallHodT = (Number(e.wallHodT) || 0) + dt; if (e.wallHodT >= WALL.hod.refill) { e.wallHodT = 0; e.wallHod = (Number(e.wallHod) || 0) + 1; } }
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy);
  if (e.farBelow) { e.aggro = false; if (s.attack && !airborne) endMove(e, s, .6); }
  else if (!e.aggro && p.hp > 0 && d <= WALL.sight) e.aggro = true;
  if (e.wallState === "dazed" && !s.attack) { e.wallT = (Number(e.wallT) || 0) - dt; if (e.wallT <= 0) { e.wallState = "walk"; s.gap = Math.max(s.gap, .35); } return true; }
  if (s.attack) { s.t -= dt; RUN[s.attack]?.(e, s, w); return true; }
  if (!e.aggro) { const a = ((hashSeed(e.id) % 628) / 100 + F.clock * .2) % TAU, vx = Math.cos(a) * WALL.roam.idle * dt, vy = Math.sin(a * .7) * WALL.roam.idle * dt; if ((!w.open || w.open(e.x + vx, e.y + vy)) && w.move(e, vx, vy)) { e.wallStep += hyp(vx, vy); face(e, vx, vy); } return true; }
  // between moves: it keeps its distance, sidling round her
  // it closes in for the trowel when the trowel is ready, else keeps its distance (its other moves want room)
  const R = WALL.roam, speed = R.speed * (Number(e.speedMultiplier) || 1) * dt, near = s.cd.wallTrowel > 0 ? R.near : R.close; let tx = p.x, ty = p.y;
  if (d < near) { if (d < .3) { const a = frac(`${e.id}:wall-away:${s.seq || 0}`) * TAU; tx = e.x + Math.cos(a) * 2; ty = e.y + Math.sin(a) * 2; } else { tx = e.x - dx; ty = e.y - dy; } }
  else if (d <= R.far) { const side = hashSeed(`${e.id}:wall-orbit:${Math.floor(F.clock / 6)}`) % 2 ? 1 : -1; tx = e.x - dy / (d || 1) * side * 2; ty = e.y + dx / (d || 1) * side * 2; }
  const mx = tx - e.x, my = ty - e.y, mm = hyp(mx, my);
  if (mm > .2) { turnToward(e, mx, my, R.turn, dt); const h = wallHeading(e); if ((!w.open || w.open(e.x + h.x * speed, e.y + h.y * speed)) && !workAt(e, Math.round(e.x + h.x * (WALL.body.probe + speed)), Math.round(e.y + h.y * (WALL.body.probe + speed))) && w.move(e, h.x * speed, h.y * speed)) e.wallStep = (Number(e.wallStep) || 0) + speed; else face(e, -h.y, h.x); }
  if (s.gap > 0 || p.hp <= 0) return true;
  const ready = movesOf(e).filter((id) => !(s.cd[id] > 0) && d >= A(id).range[0] && d <= A(id).range[1] && (!(id in COST) || (e.wallPhase === 2 && !BUILDS.includes(id)) || (Number(e.wallHod) || 0) >= COST[id]));
  if (!ready.length) return true;
  const pool2 = ready.length > 1 ? ready.filter((id) => id !== s.last) : ready, id = pool2[hashSeed(`${e.id}:wall-pick:${s.seq || 0}`) % pool2.length];
  begin(e, s, w, id);
  return true;
}

// ---------------------------------------------------------------- a stand-in's frame (the stonework a blow can strike)
// It follows its structure: the face of the block nearest her (a pillbox's own face), so a blow aimed at the wall lands on it; a block's worth
// of damage takes the struck block away (a pillbox stands whole until it breaks). A pillbox's sentry looses its bolts from here. When its
// structure is gone, or its Wallwright, it goes quietly (no reward, no kill).
const FACE = { x: 0, y: 0 };
export const workOwner = (e, enemies) => { for (const q of enemies || []) if (q.id === e.wallOf && isWall(q)) return q; return null; };
export const workOf = (owner, e) => { for (const W of owner?.wallFx?.works || []) if (W.on && W.id === e.wallWorkId) return W; return null; };
export function workGone(e) { e.dead = true; e.hp = 0; e.rewarded = true; e.noRewards = true; e.untargetable = true; }
function faceOf(W, p, out) {
  if (WHOLE.includes(W.kind)) { let cx = 0, cy = 0, n = 0; for (const c of W.cells) if (c.on) { cx += c.x; cy += c.y; n++; } cx /= n || 1; cy /= n || 1; const dx = p.x - cx, dy = p.y - cy, m = hyp(dx, dy) || 1; out.x = cx + dx / m * 1.15; out.y = cy + dy / m * 1.15; out.cx = cx; out.cy = cy; return out; }
  let best = null, bd = Infinity; for (const c of W.cells) { if (!c.on) continue; const d = hyp(p.x - c.x, p.y - c.y); if (d < bd) { bd = d; best = c; } }
  if (!best) return null; const dx = p.x - best.x, dy = p.y - best.y, m = hyp(dx, dy) || 1, k = Math.min(.8, m * .5); out.x = best.x + dx / m * k; out.y = best.y + dy / m * k; out.cx = best.x; out.cy = best.y; return out;
}
export function worksFrame(e, s, w) {
  const dt = Number(w.dt) || 0, owner = workOwner(e, w.enemies), W = workOf(owner, e);
  if (e.dead) return true;
  if (!owner || owner.dead || !W) { if (owner && W) liftWork(owner, w, W); workGone(e); return true; }
  if (!(dt > 0)) return true;
  e.recoil = 0; e.hitStun = 0; e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.aggro = true;
  const p = w.player;
  // the blows it took: a course or ramp loses its blocks nearest her, one a block's worth
  if (!WHOLE.includes(W.kind)) { const per = wallBlockHp(owner), keep = Math.max(0, Math.ceil((Number(e.hp) || 0) / per - 1e-9));
    while (cellsOn(W) > keep) { let best = null, bd = Infinity; for (const c of W.cells) { if (!c.on) continue; const d = hyp(p.x - c.x, p.y - c.y); if (d < bd) { bd = d; best = c; } } if (!best) break; liftCell(owner, w, W, best); } }
  const most = workHpFor(owner, W); if (e.hp > most) e.hp = most; W.hp = e.hp;
  if (!cellsOn(W) || !(e.hp > 0)) { liftWork(owner, w, W); workGone(e); return true; }
  if (!faceOf(W, p, FACE)) { liftWork(owner, w, W); workGone(e); return true; }
  e.x = FACE.x; e.y = FACE.y; e.wallCx = FACE.cx; e.wallCy = FACE.cy;
  if (W.kind === "pillbox") sentry(owner, e, W, w, dt); else if (W.kind === "mortarbox") mortarTube(owner, e, W, w, dt); else if (W.kind === "hive") barracks(owner, e, W, w, dt);
  return true;
}
// the pillbox's sentry: its slit turns slowly toward her; while she stands within its arc and range, a bolt every `every` s
function sentry(owner, e, W, w, dt) {
  const P = WALL.pillbox, p = w.player, cx = e.wallCx, cy = e.wallCy, dx = p.x - cx, dy = p.y - cy, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d;
  const cur = Math.atan2(W.sy, W.sx), want = Math.atan2(uy, ux); let diff = ((want - cur) % TAU + TAU * 1.5) % TAU - Math.PI;
  const turn = Math.max(-P.track * dt, Math.min(P.track * dt, diff)); W.sx = Math.cos(cur + turn); W.sy = Math.sin(cur + turn); diff -= turn;
  W.next -= dt; if (W.next > 0 || p.hp <= 0 || owner.farBelow) return;
  if (Math.abs(diff) > P.arc || d > P.range) { W.next = .2; return; }
  const F = wallPools(owner), q = oldest(F.bolts), ox = cx + W.sx * 1.15, oy = cy + W.sy * 1.15;
  q.on = true; q.x = ox; q.y = oy; q.vx = ux * P.bolt.speed; q.vy = uy * P.bolt.speed; q.t = 0; q.life = P.bolt.life; q.dmg = wallDmg(owner, "wallPillbox"); q.of = W.id; q.shot = false; q.r = P.bolt.r; W.next = P.every;
}

// a mortar box's tube: it turns toward her; while she is within range, a shell every `every` s, its landing marked `warn` s ahead
function mortarTube(owner, e, W, w, dt) {
  const B = WALL.mortarBox, p = w.player, dx = p.x - e.wallCx, dy = p.y - e.wallCy, d = hyp(dx, dy) || 1; W.sx = dx / d; W.sy = dy / d;
  W.next -= dt; if (W.next > 0 || p.hp <= 0 || owner.farBelow) return; if (d > B.range) { W.next = .3; return; }
  W.next = B.every; stone(owner, e.wallCx, e.wallCy - .3, p.x, p.y, 2.8, B.shell.warn);
  blast(owner, "shell", p.x, p.y, { warn: B.shell.warn, air: B.shell.warn - .15, r: B.shell.r, dmg: wallDmg(owner, "wallMortarBox"), src: "wallMortarBox", seq: W.seq }); burst(owner, 0, e.wallCx, e.wallCy - .2, .4, .3);
}
// a barracks box: a worker every `every` s while fewer than `alive` of its workers stand, `total` from one box; their roles in turn
function barracks(owner, e, W, w, dt) {
  const H = WALL.hive; W.next -= dt; if (W.next > 0 || W.made >= H.total || owner.farBelow || w.player.hp <= 0) return; W.next = H.every;
  if (wallMites(owner, w.enemies) >= H.alive) return;
  const R = WALL.mites.roles, role = R[(W.made + hashSeed(`${W.id}:roles`)) % R.length], a = frac(`${W.id}:out:${W.made}`) * TAU, x = e.wallCx + Math.cos(a) * 1.2, y = e.wallCy + Math.sin(a) * 1.2;
  const m = w.spawnWallMite?.(owner, role, x, y, `${W.id}:mite:${W.made}`); W.made++; if (m) burst(owner, 0, m.x, m.y, .5, .35);
}
export const wallMites = (owner, enemies) => { let n = 0; for (const q of enemies || []) if (isWallMite(q) && !q.dead && q.wallMiteOf === owner.id) n++; return n; };

// ---------------------------------------------------------------- its workers (MITE_KIND): a worker beetle, a soldier ant, a swarm
// Each its own brain (monster-pack.ts updatePackMonster hands it here): the biter walks to her and bites (its bite marked by its rearing,
// e.wallMiteWind); the gunner keeps its distance, aims its musket (its line drawn) and fires a shot through its master's bolt pool (stone
// stops it); the swarm flies over stone, circling her, stinging. Each crumbles after WALL.mites.life s, or when its Wallwright falls.
export function miteGone(e, owner = null) { e.dead = true; e.hp = 0; e.rewarded = true; e.noRewards = true; e.untargetable = true; if (owner?.wallFx) burst(owner, 4, e.x, e.y, .6, .5); }
export function wallMiteFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (e.dead) return true;
  let owner = null; for (const q of w.enemies || []) if (q.id === e.wallMiteOf && isWall(q)) { owner = q; break; }
  if (!owner || owner.dead) { miteGone(e, owner); return true; } if (!(dt > 0)) return true;
  e.wallMiteLife = (Number.isFinite(e.wallMiteLife) ? e.wallMiteLife : WALL.mites.life) - dt; if (e.wallMiteLife <= 0) { miteGone(e, owner); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.aggro = true;
  const p = w.player, role = WALL.mites[e.wallMiteRole] ? e.wallMiteRole : "biter", T = WALL.mites[role], dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1, speed = T.speed * dt;
  e.wallMiteCd = Math.max(0, (Number(e.wallMiteCd) || 0) - dt); if (Math.abs(dx) > .05) e.facingX = dx > 0 ? 1 : -1;
  const step = (vx, vy) => { if (role === "swarm") { e.x += vx; e.y += vy; return true; } if ((!w.open || w.open(e.x + vx, e.y + vy)) && w.move(e, vx, vy)) return true; return false; };
  const walk = (tx, ty) => { const mx = tx - e.x, my = ty - e.y, m = hyp(mx, my); if (m < .05) return; const k = Math.min(speed, m) / m; if (step(mx * k, my * k)) e.wallMiteStep = (Number(e.wallMiteStep) || 0) + Math.min(speed, m); else if (step(-my * k, mx * k)) e.wallMiteStep = (Number(e.wallMiteStep) || 0) + Math.min(speed, m); };
  const hit = Math.max(1, Math.ceil((Number(e.damage) || 1) * T.hit));
  if (p.hp <= 0) return true;
  if (role === "biter") {
    if (e.wallMiteWind > 0) { e.wallMiteWind = Math.max(0, e.wallMiteWind - dt / T.windup); if (e.wallMiteWind <= 0) { e.wallMiteCd = T.gap; if (d <= T.reach + .2) hurt(e, w, hit, "wallMite", { jumpable: true }); } return true; }
    if (d <= T.reach && !(e.wallMiteCd > 0)) { e.wallMiteWind = 1; return true; }
    walk(p.x - dx / d * .6, p.y - dy / d * .6); return true; }
  if (role === "gunner") {
    if (e.wallMiteWind > 0) { e.wallMiteWind = Math.max(0, e.wallMiteWind - dt / T.aim); if (e.wallMiteWind <= 0) { e.wallMiteCd = T.gap; const F = wallPools(owner), q = oldest(F.bolts), ax = e.wallMiteAimX || dx / d, ay = e.wallMiteAimY || dy / d;
        q.on = true; q.x = e.x + ax * .5; q.y = e.y + ay * .5; q.vx = ax * T.shot.speed; q.vy = ay * T.shot.speed; q.t = 0; q.life = T.shot.life; q.dmg = hit; q.of = e.id; q.shot = true; q.r = T.shot.r; burst(owner, 0, q.x, q.y, .25, .2); }
      return true; }
    if (d >= T.near - .5 && d <= T.far + 1 && !(e.wallMiteCd > 0)) { e.wallMiteWind = 1; e.wallMiteAimX = dx / d; e.wallMiteAimY = dy / d; return true; }
    if (d < T.near) walk(e.x - dx, e.y - dy); else if (d > T.far) walk(p.x, p.y); else { const side = (hashSeed(e.id) & 1) ? 1 : -1; walk(e.x - dy / d * side, e.y + dx / d * side); }
    return true; }
  // the swarm: round her, `orbit` tiles off, a sting within `reach` every `every` s
  const ang = Math.atan2(e.y - p.y, e.x - p.x) + dt * 2.4; walk(p.x + Math.cos(ang) * T.orbit, p.y + Math.sin(ang) * T.orbit);
  if (d <= T.reach + T.orbit * .3 && !(e.wallMiteCd > 0)) { e.wallMiteCd = T.every; hurt(e, w, hit, "wallMite", { jumpable: false }); e.wallMiteWind = 1; } else e.wallMiteWind = Math.max(0, (Number(e.wallMiteWind) || 0) - dt * 3);
  return true;
}

// its damage window (wallwright-hooks.ts wallLandHit): dazed, every blow × WALL.boulder.dazeMult
export function wallWindowMult(e) { return isWall(e) && !e.dead && e.wallState === "dazed" ? WALL.boulder.dazeMult : 1; }
export const wallWindowExtra = (e, actual) => { const k = wallWindowMult(e); return k > 1 && actual > 0 ? Math.round(actual * (k - 1)) : 0; };

// ---------------------------------------------------------------- where it is laid (pure, pinned per place)
const NEIGH = f([[1, 0], [-1, 0], [0, 1], [0, -1]]);
const NOT_BESIDE = f(["landCrab", "mireCroc", "ironCroc", "hoopwarden", "hitchcrown", "hingePair", "kitefather", "lemur", "unfolder", "belfry", WALL_KIND]);
const busyKind = (q) => NOT_BESIDE.includes(q.kind) || q.landCrab || q.croc || q.bruiser || q.lemurTroupe || q.hoopwarden || q.hitchcrown || q.hingePair || q.kitefather || q.worldBeast || q.wallwright;
// The Wallwright a section first seen at version `V` holds (none or one), deterministic per seed and section. `home`: keep country (the hooks
// hand it, landscape.ts castleSection). Never in a town, far domain, great building, keep, Pentagon, underwater, the sky or a seed realm, nor
// beside another lesser beast or mid-boss.
export function wallFieldSpawns(map, seed, rx, ry, V = 0, home = false, slain = null) {
  const T = WALL_SPAWN; if (!T.versions.includes(V) || !map || Math.floor(Math.hypot(Number(rx) || 0, Number(ry) || 0)) < WALL.ring) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  if ((map.enemySpawns || []).some(busyKind)) return [];
  // `home`: version 1 keep country (castleSection within WALL_SPAWN.castleNear); version 2 near a castle or a great keep (wallwright-hooks.ts wallHome)
  const key = `${seed}:${T.key}:v${V}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= (V === 1 ? (home ? T.homePerThousand : T.perThousand) : home ? T.roam.home : T.roam.away)) return [];
  const id = `${key}:0`; if (slain?.(id)) return [];
  const W = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])].filter((o) => Number.isFinite(o?.x) && Number.isFinite(o?.y));
  const ok = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= W) return false; const t = tiles[y * W + x]; return !!t && !t.blocked && !t.structure && !t.buildingId && !t.canopy && !t.environment && !t.hazard && !t.stair && !t.door && !t.water && !t.pit && !t.slope && !T.avoid.test(String(t.kind || "")); };
  const elev = (x, y) => Number(tiles[y * W + x]?.elev) || 0;
  const region = new Int16Array(W * W).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < W * W; i++) { if (region[i] >= 0 || !ok(i % W, (i / W) | 0)) continue; const r = sizes.length; let n = 0; region[i] = r; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % W, y = (j / W) | 0; n++;
      for (const [ex, ey] of NEIGH) { const nx = x + ex, ny = y + ey, k = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= W || region[k] >= 0 || !ok(nx, ny) || elev(nx, ny) !== elev(x, y)) continue; region[k] = r; stack.push(k); } }
    sizes.push(n); }
  const order = [];
  for (let y = T.fromEdge; y < W - T.fromEdge; y++) for (let x = T.fromEdge; x < W - T.fromEdge; x++) if (ok(x, y) && sizes[region[y * W + x]] >= T.room) order.push([hashSeed(`${key}:${x}:${y}`), x, y]);
  order.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  for (const [, x, y] of order) { const r = region[y * W + x]; let fine = true;
    for (let qy = -T.pad; qy <= T.pad && fine; qy++) for (let qx = -T.pad; qx <= T.pad && fine; qx++) fine = ok(x + qx, y + qy) && region[(y + qy) * W + x + qx] === r;
    if (!fine || !busy.every((o) => hyp(o.x - x, o.y - y) >= T.clearOf)) continue;
    return [{ id, kind: WALL_KIND, x, y, wallwright: true, boss: false, traits: [] }]; }
  return [];
}
// Whether a place first generated now holds it: `kind` "keep" | "hall" | "crossing", `ring` its section's, `V` the pin's version (1: release
// 1492's odds; 2, the rework's). The roll itself is the same stream, so only the odds differ.
export function wallRoll(seed, id, kind, ring, V = WALL_PLACES.version) {
  const P = WALL_PLACES, T = P[kind]; if (!T || (Number(ring) || 0) < WALL.ring) return false;
  return hashSeed(`${seed}:${P.stream}:${kind}:${id}`) % 1000 < (V === 1 ? P.v1[kind] : T.perThousand);
}
export const wallPlaceId = (seed, id) => `${seed}:${WALL_PLACES.stream}:${id}`;
// Its spawn on a dungeon floor `map` (as loaded, with every other creature and object in place), or []: reachable from the entry, on open floor.
export function wallPlaceSpawns(map, seed, id, kind, slain = null) {
  const P = WALL_PLACES; if (!map?.tiles?.length || !P[kind]) return [];
  if ((map.enemySpawns || []).some((q) => q.wallwright || q.hitchcrown || q.hingePair || q.kind === "hitchcrown" || q.kind === "hingePair")) return [];
  const sid = wallPlaceId(seed, id); if (slain?.(sid)) return [];
  const w = map.width, h = map.height || Math.floor(map.tiles.length / w), T = map.tiles, entry = map.entry || { x: 1, y: 1 };
  const walkable = (t) => !!t && !t.blocked && !t.hole && !t.hallVoid && !P.lethal.test(String(t.kind || ""));
  const reach = new Uint8Array(w * h), st = [], e0 = Math.floor(entry.y) * w + Math.floor(entry.x);
  if (e0 >= 0 && e0 < w * h && walkable(T[e0])) { reach[e0] = 1; st.push(e0); }
  while (st.length) { const i = st.pop(), x = i % w, y = (i - x) / w; for (const [ex, ey] of NEIGH) { const nx = x + ex, ny = y + ey, j = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[j] || !walkable(T[j])) continue; reach[j] = 1; st.push(j); } }
  const floor = (x, y) => { if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return null; const t = T[y * w + x]; return t && reach[y * w + x] && !t.doorway && !t.door && !t.hazard && !t.environment && !t.water && !t.pit && !t.chasm && !t.slope && !t.plate && !t.pentFinaleClear && !t.balcony && !t.stair && !t.trap && !t.build && !["bridge", "sealedGate", "dungeonWater", "canyon"].includes(t.kind) ? t : null; };
  const things = (map.objects || []).filter((o) => Number.isFinite(o?.x) && Number.isFinite(o?.y)), others = (map.enemySpawns || []).filter((q) => Number.isFinite(q?.x) && Number.isFinite(q?.y));
  const key = `${seed}:${P.stream}:spot:${id}`, order = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (floor(x, y)) order.push([hashSeed(`${key}:${x}:${y}`), x, y]);
  order.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  for (const [, x, y] of order) { const e0v = Number(floor(x, y).elev) || 0; let fine = true;
    for (let qy = -P.pad; qy <= P.pad && fine; qy++) for (let qx = -P.pad; qx <= P.pad && fine; qx++) { const t = floor(x + qx, y + qy); fine = !!t && (Number(t.elev) || 0) === e0v; }
    if (!fine || hyp(x - entry.x, y - entry.y) < P.fromEntry || !things.every((o) => hyp(x - o.x, y - o.y) >= P.clearOf) || !others.every((q) => hyp(x - q.x, y - q.y) >= P.apart)) continue;
    return [{ id: sid, kind: WALL_KIND, x, y, wallwright: true, wallPlace: kind, boss: false, traits: [] }]; }
  return [];
}

// ---------------------------------------------------------------- the save record
// save.wallwrights (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [spawn ids] } — the
// fallen, so none is laid again however its ground is reloaded (it pays once). At most `keep`, the newest last.
export const WALL_SAVE = f({ keep: 400 });
export function ensureWallState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.wallwrights && typeof save.wallwrights === "object" && !Array.isArray(save.wallwrights) ? save.wallwrights : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 260))].slice(-WALL_SAVE.keep) : [];
  save.wallwrights = { ...raw, v: 1, slain };
  return save.wallwrights;
}
export function noteWallSlain(save, id) { const S = ensureWallState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > WALL_SAVE.keep) S.slain.splice(0, S.slain.length - WALL_SAVE.keep); return true; }
export const wallSlainBefore = (save, id) => Array.isArray(save?.wallwrights?.slain) && save.wallwrights.slain.includes(id);
