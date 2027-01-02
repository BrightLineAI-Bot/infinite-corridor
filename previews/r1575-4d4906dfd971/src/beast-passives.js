// Beast passives (Tim, 2026-12-12): what the three lesser world beasts teach on their first kill. Pure data, no imports, so
// echoes.ts (which builds their Echo rows from this table) and beast-passive-run.ts (which carries them out) can both read it.
//
// HOW THEY ARE HELD: as the beast's Echo. A beast's first-kill reward has been its Echo since release 337 (certain on the first
// kill, held in save.echoes.owned, set in the three notches or a Transit Lattice Echo slot, caught up on load for a beast slain
// before). These three ride that record: the Echo id is the creature's kind (landCrab, mireCroc, ironCroc), so the Echoes screen,
// the Lattice, the progression table (progression.ts echo rows, `echo:<kind>`) and the spider's lookup_rules (hunter-rules.ts reads
// the progression rows) all know them with no new save state. Being set or set aside is what turns one on: Mire Walk replaces the
// Aegis only while it is set, so a parry build keeps its Aegis by leaving it out.
//
// The three, granted with a PASSIVE LEARNED banner and a Journal line (beast-passive-run.ts grantBeastPassive):
//   Electroshock (the Land Crab)  every dodge or dash lays a short trail of crackling discharge patches along its path; each pulses
//                                 magic damage (Focus, as the Cloudfront's lightning) into the foes standing in it. A Soaked foe it
//                                 touches takes the Cloudfront's Soaked multiple and is Shocked (and so Electrified), exactly as a
//                                 cloud's bolt leaves it (cloudfront.ts soaked, shockFoe): the same statuses, never a second set.
//   Mire Walk (the Loamwake)      casting the Aegis sends the Wayfarer under the ground instead of raising it (the Aegis's own
//                                 cooldown starts as usual). Underground she is untouchable and unseen, cannot attack or cast, and
//                                 only a moving V-wake shows (the Loamwake's own). She moves MIRE_WALK.long.free tiles free, then pays stamina a tile (and a second past the free time), and
//                                 may pass under ordinary walls (MIRE_WALK.pass), never beyond the map's edge, never under a gate,
//                                 seal or barrier of any kind, never under lava, the void or deep water, and she surfaces only on
//                                 ground she could have walked to from where she went down (a sealed arena, a locked room, a boss
//                                 barrier stay shut). She pops up on the nearest such tile; with none, where she went down.
//   Auger Leap (the Augerjaw)     with Aerial Step slotted on the bar (Tim, 2026-12-12: it must be equipped; it need not be cast),
//                                 Jump again in the air for a second jump, spending one Aerial Step charge. One a jump; no charge,
//                                 no second jump until the charges refill as Aerial Step's do.

// The Echo of each beast, by its kind: `name` (player-facing), `creature` (the Echoes screen's "from"), `cost` (notches), `trigger`.
export const BEAST_PASSIVES = Object.freeze({
  landCrab: Object.freeze({ key: "electroshock", name: "Electroshock", creature: "The Land Crab", cost: 2, trigger: "dodge" }),
  mireCroc: Object.freeze({ key: "mire-walk", name: "Mire Walk", creature: "The Loamwake", cost: 2, trigger: "spell" }),
  ironCroc: Object.freeze({ key: "auger-leap", name: "Auger Leap", creature: "The Augerjaw", cost: 1, trigger: "jump" }),
  hoopwarden: Object.freeze({ key: "rebound", name: "Rebound", creature: "The Hoopwarden", cost: 1, trigger: "shot" }), // (Tim, 2026-12-26; design catalogue M3)
  hitchcrown: Object.freeze({ key: "usurper", name: "Usurper", creature: "The Hitchcrown", cost: 2, trigger: "kill" }), // (Tim, 2026-12-27; his catalogue's third boss)
  hingePair: Object.freeze({ key: "pairing", name: "Pairing", creature: "The Hinge Pair", cost: 2, trigger: "hit" }), // (Tim, 2026-12-27; his catalogue's M5)
  wallwright: Object.freeze({ key: "mason-eye", name: "Mason's Eye", creature: "The Wallwright", cost: 1, trigger: "build" }), // (Tim, 2026-12-28; his catalogue's M2)
  kitefather: Object.freeze({ key: "tether", name: "Tether", creature: "The Kitefather", cost: 2, trigger: "shot" }), // (Tim, 2026-12-28; his catalogue's M4)
});
export const BEAST_PASSIVE_KINDS = Object.freeze(Object.keys(BEAST_PASSIVES));
// The slain-record id of each beast (land-crab.ts LAND_CRABS / mire-croc.ts MIRE_CROCS / iron-croc.ts IRON_CROCS `key`): a journey
// that slew one before this release is given its passive once on load (echoes.ts grantSlainEchoes reads save.landCrab and save.crocs).
export const BEAST_SLAIN_KEYS = Object.freeze({ landCrab: ":land-crab:", mireCroc: ":mire-croc:", ironCroc: ":iron-croc:", hoopwarden: ":hoopwarden:", hitchcrown: ":hitchcrown:", hingePair: ":hinge-pair:", wallwright: ":wallwright", kitefather: ":kitefather:" }); // the Wallwright: its overworld ids carry ":wallwright:", its places' ":wallwright-place:"

// ELECTROSHOCK. A dodge lays up to `perDash` patches, one each `spacing` tiles along the dash (the first where it began); a dodge
// less than `dashGap` s after the last that laid a trail lays none (a burst of dashes cannot carpet the floor). At most `max`
// patches live (a fixed pool: the oldest goes first). Each lasts `life` s, `radius` tiles across its middle, and pulses every `pulse` s:
// up to `maxFoes` foes standing in it take `share` of the spell power of a `damage` spell (game.ts spellPower, magic: Focus scales
// it, as the Cloudfront's bolts). A foe is struck by one patch a pulse at most (`hitGap` s between its blows from any patch).
// A Soaked foe struck takes the Cloudfront's Soaked multiple (CLOUDFRONT.soaked.damage) and is Shocked and Electrified.
// burst: with Electroshock set, every dodge pop (game.ts DODGE_BURST) deals this much more (the trail is its rider, unchanged).
export const ELECTROSHOCK = Object.freeze({ perDash: 3, spacing: .7, dashGap: .4, max: 6, life: 3, radius: .6, pulse: .5, damage: 10, share: .16, maxFoes: 4, hitGap: .45, burst: .2 });
// The patches' look: a crackling blue-white ring and `bolts` forks inside it (reduced motion: the ring alone, steady).
export const ELECTROSHOCK_VIEW = Object.freeze({ bolts: 3, ring: "#9fd8ff", core: "#eaf7ff", glow: "rgba(120,190,255,", glowRgb: "120,190,255",
  // Presentation polish (2026-12-12): a patch pops in over `pop` s (an ease-out overshoot), flashes `flash` s at each pulse, and
  // fades and draws in over its last `fade` s (Close View's floor: see floorLift). `squash` the standard view's floor slant (Close View paints its floor from above: 1).
  // The low tier draws `lowBolts` forks and no glow sprite.
  pop: .16, flash: .12, fade: .6, squash: .6, lowBolts: 2, glowAlpha: .42, ringAlpha: .9, haloWidth: 3.2,
  floorLift: 1.7, floorLine: 1.4 }); // Close View's floor texture is lit and filtered: its glow `floorLift` brighter, its lines `floorLine` wider

// MIRE WALK. Underground for `seconds` s; standing still does not run that clock, for up to `still` s in all (so at most
// seconds + still); the Aegis pressed again surfaces her at once unless it can recast (below); `tiles` is the free distance the text
// names (long.free). She moves at `speed`
// tiles a second. `pass`: the blocked tile kinds she may pass under (ordinary walls: a dungeon's walls, the old overworld's rock;
// every other blocked kind, a gate, seal, barrier, door, castle or tower wall, the Pentagon's walls, is never passed), and never
// a tile of a building, structure or enclosure. Surfacing: the nearest tile she could walk to from where she went down (a full flood of
// the floor, once, at the dive), on her own level, within `surface` tiles; with none, where she went down. `guardMs` ms of i-frames on
// surfacing; the wake: a V every `wakeEvery` s, `wakeLife` s each, in a pool of `wakes`.
// THE LONGER DIVE (Tim, 2026-12-30: "test the longer dive... see how the stamina increases with steps"; "your stamina investment
// should pay off"): `tiles` is no longer a cap. Free: the first `long.free` tiles moved and the first `long.freeTime` s under.
// Tiles: each further whole tile costs stamina as she crosses into it, from the flat ladder (mireStepCost) `long.step` (30, 45, 60,
// 75) and `long.stepAfter` more for each tile past it (90, 105, ...). Time: every second under past `freeTime` costs `drainPerSec`
// stamina, taken frame by frame, standing still too. When she cannot pay a tile or the frame's drain she surfaces where she stands
// (the usual surface spot). The clock (`seconds`, and `still` once) still ends every dive whatever her stamina. The Aegis pressed below
// recasts only when it has recovered or Essence Walk can pay for it (ESSENCE_WALK.costs.aegis): the recast restarts the `seconds`
// clock (never the `still` hold, never the free time) and keeps the ladder where it stood (no new free tiles); otherwise the press
// surfaces her. Surfacing ends the dive, and the next dive starts at rung 0. `maxUnder`: seconds under the ground in all, across
// every recast and the stand-still hold; then she surfaces whatever recasts or stamina remain (so cooldown gear that makes recasts
// free never keeps her under for good). A dive is never saved (release 1273). `drainCue`: a drain cue ("-20") each this many s.
export const MIRE_WALK = Object.freeze({ seconds: 4, still: 2, tiles: 4, speed: 3.2, surface: 6, guardMs: 300, wakeEvery: .12, wakeLife: .7, wakes: 8,
  long: Object.freeze({ free: 4, freeTime: 4, step: Object.freeze([30, 45, 60, 75]), stepAfter: 15, drainPerSec: 20, drainCue: 1, maxUnder: 12 }),
  pass: Object.freeze(["wall", "deepWall", "blocked", "ember", "glass", "ash", "crag", "moorStone", "rock", "stone", "boulder"]) });
// The stamina the paid tile `rung` costs (0: the first tile past the free ones): 30, 45, 60, 75, 90, 105, ... (a flat ladder: Tim,
// 2026-12-30, a bigger pool buys more tiles and time).
export function mireStepCost(rung) {
  const L = MIRE_WALK.long, k = Math.max(0, Math.floor(Number(rung) || 0)), n = L.step.length;
  return k < n ? L.step[k] : L.step[n - 1] + (k - n + 1) * L.stepAfter;
}

// Mire Walk's look (presentation only, 2026-12-12 polish): the dive's puff and the surfacing's burst (`burst` s each, a pool of
// `bursts`): a dust ring from `ring0` to `ring1` tiles and `clods` clods (`lowClods` on the low tier, none under reduced motion) thrown
// `throw` tiles out and `hop` tiles high; the dive's puff is `dive` of the burst's size. Surfacing, the standard view's sprite rises
// `rise` tiles out of the ground and fades in over `emerge` s, and diving it sinks the same way over `sink` s (Reduced Motion: the fade alone). The ridge's earth and the wake's colours.
// The longer dive's cues (2026-12-30): each paid tile lifts its cost ("-15") off the ridge in stamina green, rising `costRise` tiles over
// `costLife` s (a pool of `costs`; reduced motion: it fades in place); when she cannot pay, "SURFACING" in amber where she comes up.
// The text is `costSize` of a tile tall (at least `costMin` px). Standard View only (Close View's floor texture cannot hold a word).
export const MIRE_WALK_VIEW = Object.freeze({ sink: .14, emerge: .2, rise: .3, burst: .5, bursts: 3, ring0: .25, ring1: .95, clods: 7, lowClods: 4, throw: .85, hop: .45, dive: .7, squash: .6,
  dust: "rgb(206,184,140)", earth: "rgb(70,52,32)", turned: "rgb(150,124,86)", clod: "rgb(150,124,86)", clodEdge: "rgb(52,38,22)", wake: "rgb(206,184,140)",
  costs: 3, costLife: .75, costRise: .55, costSize: .34, costMin: 11, costColor: "#a8d77a", shortColor: "#ffb35a", costEdge: "rgba(0,0,0,.85)", shortText: "SURFACING" });

// AUGER LEAP. The second jump lasts as a fresh jump does (game.ts JUMP), from where she is in the air; its arc starts from her
// height then (game.ts jumpLift `airJump`). The boots' spark-burst: `sparks` short arcs (`still` under reduced motion), `life` s.
export const AUGER_LEAP = Object.freeze({ sparks: 5, still: 1, life: .28, reach: .55, color: "#ffd78a",
  ring: .3, ringLife: .3, ringColor: "rgb(255,215,138)" }); // the boots' ring (presentation, 2026-12-12 polish): `ring` tiles out over `ringLife` s, at her height

// REBOUND (the Hoopwarden). While it is set, every tool shot thrown (tool-shots.ts) carries `bounces` rebounds: meeting a wall inside the
// section it turns off it as the Hoopwarden turns off a canyon wall (game.ts updateProjectiles), once. A boomerang's own turn, a
// grenade's burst and a Sunburst Ricochet come first; the section's edge is a seam, never a wall.
export const REBOUND = Object.freeze({ bounces: 1 });

// USURPER (the Hitchcrown). While it is set, felling a foe while it is staggered (hitchcrown.ts hitchStaggered: a poise break, a stun past a
// flinch, a boss's broken poise) gives `seconds` s in which every blow she lands deals `damage` more (game.ts landHit) and she moves `speed`
// faster (game.js?v=r1575-4d4906dfd971's walk), as a crown takes a new host. A fresh kill restarts it; it never stacks. Runtime only (game.usurperUntil).
export const USURPER = Object.freeze({ seconds: 3, damage: .15, speed: .15 });

// PAIRING (the Hinge Pair). While it is set, a blow that lands on a foe other than the last one she struck, within `window` s of that
// blow, deals `bonus` more (game.ts landHit; hinge-pair.ts pairingExtra), as the masks wound only when both are struck. Runtime only.
export const PAIRING = Object.freeze({ window: 1, bonus: .2 });

// MASON'S EYE (the Wallwright). While it is set, her stone blocks stack `stack` higher (three where they stacked two: building.ts stoneStack;
// she climbs a third as she climbs a second, from the block below it) and every build she raises stands `life` s longer (building.ts buildLife).
export const MASON_EYE = Object.freeze({ stack: 1, life: 5 });

// TETHER (the Kitefather). The catalogue gave it to Grapple or Pull tools, which the Wayfarer does not carry, so it rides her thrown tools:
// while it is set, every tool shot she throws pays out a line from where it left her hand (kitefather.ts kiteTick watches at most `watch`
// shots at once). When the shot ends (a hit, a wall, its range) the line hangs `seconds` s; each foe crossing it (within `r` of the line)
// takes `share` of the shot's hit, once a line, at most `foes` foes a line. At most `lines` lines hang (the oldest gives way). Runtime only.
export const TETHER = Object.freeze({ seconds: 3, share: .3, lines: 4, watch: 6, foes: 8, r: .45 });

// What each passive says (the Echoes screen, the progression table's "What it does", the spider). Built from the numbers above.
export const BEAST_PASSIVE_TEXT = Object.freeze({
  landCrab: `Every dodge or dash leaves up to ${ELECTROSHOCK.perDash} crackling discharge patches along its path for ${ELECTROSHOCK.life} s (${ELECTROSHOCK.max} at most). Each pulses lightning into the foes standing in it every ${ELECTROSHOCK.pulse} s, growing with Focus. A Soaked foe takes the Soaked bonus and is Shocked and Electrified, as by the Cloudfront's lightning.`,
  mireCroc: `Casting the Aegis sends you under the ground instead (its cooldown as usual): untouchable and unseen for ${MIRE_WALK.seconds} s (standing still holds the clock, up to ${MIRE_WALK.still} s more), only a wake showing. The first ${MIRE_WALK.long.free} tiles and ${MIRE_WALK.long.freeTime} s are free; each tile past them costs stamina (${MIRE_WALK.long.step.join(", ")}, then ${MIRE_WALK.long.stepAfter} more a tile) and each second past them ${MIRE_WALK.long.drainPerSec}, standing still too, and when you cannot pay you surface. Pass under ordinary walls but never a gate, seal, barrier, deep water, lava or the void, and surface on the nearest ground you could have walked to. No attacks or casts below. Press the Aegis again: recovered, or paid through Essence Walk, it renews the ${MIRE_WALK.seconds} s (the tile costs carry on); otherwise you surface. At most ${MIRE_WALK.long.maxUnder} s under in all. Leave it out of your notches to parry with the Aegis.`,
  ironCroc: `With Aerial Step slotted on your bar, Jump again in the air for a second jump: it spends one Aerial Step charge (Aerial Step need not be cast). One a jump; with no charge left there is none until they refill.`,
  hitchcrown: `Fell a staggered foe and take its crown: for ${USURPER.seconds} s your blows deal ${Math.round(USURPER.damage * 100)}% more and you move ${Math.round(USURPER.speed * 100)}% faster. A fresh kill renews it.`,
  hingePair: `Strike two different foes within ${PAIRING.window} s of each other and the second blow deals ${Math.round(PAIRING.bonus * 100)}% more, as the Hinge Pair's masks wound only together.`,
  wallwright: `Your stone blocks stack ${MASON_EYE.stack === 1 ? "one" : MASON_EYE.stack} higher (three blocks where two stood), and every wall or block you build stands ${MASON_EYE.life} s longer, as the Wallwright's own masonry stands.`,
  kitefather: `Your thrown tool shots pay out a glowing line behind them. When a shot ends, its line hangs for ${TETHER.seconds} s, and every foe that crosses it takes ${Math.round(TETHER.share * 100)}% of the shot's hit, as the Kitefather's tethers cut.`,
  hoopwarden: `Your thrown tools ricochet off walls: a shot that meets a wall turns off it ${REBOUND.bounces === 1 ? "once" : `${REBOUND.bounces} times`} and flies on, as the Hoopwarden turns off a canyon wall.`,
});
