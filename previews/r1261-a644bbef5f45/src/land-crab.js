// The Land Crab and Captain Mushroom (Tim, 2026-12-10): a lesser world beast. A big orange crab of the land and the beaches (it never
// enters water), its eyes on stalks, moss, small mushrooms and lichens growing on its back where a sea crab carries barnacles, its legs
// sharp as knives; on its back rides its partner, Captain Mushroom, a flying fish with a mushroom cap, who hops off to fly round the
// fight and back on again. Not one of the true world beasts (world-beasts.ts) and never in their shared pool: it turns up on new land
// (LAND_CRABS, pinned per section on its atlas entry as `landCrabVersion`), one or two to a section, at about a Margin Warden's power.
// This module holds its numbers (CRAB), its moves (CRAB_ATTACKS, spread into monster-pack.ts ATTACK_MODULES), their START / RUN
// entries, its pools, the fish's sorties, the Mushroom Guys, the spawner and the save record. Game-side pieces (mashing out of a grab,
// the spore paralysis on the shock meter, its death, the land-only step) live in land-crab-hooks.ts.
//
// The crab's six moves (every one telegraphed):
//   1 crabPincer   Pincer Strikes: two claw jabs, left then right, each spot marked a beat before it lands. Chip damage.
//   2 crabGrapple  Grapple Pincers: one or two pincers shot into the ground on cables, their landing points and cable lines marked; the
//                  cables are electrified (touching one hurts), then it hauls itself along them (struck by its body as it comes: a big hit).
//   3 crabSpout    Water Spout: a jet of water from its mouth along a marked lane; where the jet ends a spout bursts up from the ground.
//   4 crabScuttle  Crab-walk Dash: it turns side-on and dashes sideways along a marked lane, its knife feet stabbing the ground as it goes.
//   5 crabGrabOne  One-Pincer Grab: either claw reaches across a marked lane; caught, the Wayfarer is held up and cut at, then tossed
//                  away and hurt on landing. Mashed out in time she slips free before the toss.
//   6 crabGrabTwo  Two-Pincer Grab: close only (a marked circle before it); caught in both claws she is cut at, slammed down twice and
//                  dropped. Mashed out in time she slips free before the slams.
//   7 crabRail     Pincer Rail (Tim's review): one or two pincers shot out in any direction on cables, two at any angle; pincer, its
//                  start point and the other pincer make one electrified rail. It rides the rail fast (the corner too), back and forth
//                  1 to 3 times, and at each end, where a pincer bit in, it bursts: a marked ring and lightning bolts radiating out.
//   8 crabSlam     Ground Slam: one or both claws raised and slammed into marked rings; a shockwave runs out from each.
//   (always)       Knife Feet: whenever it moves, its feet hurt the Wayfarer under or beside them (a small foot hitbox, a short cooldown).
// Captain Mushroom's two moves (on its own clock, between sorties it rides the crab's back):
//   crabSpores     Spore Mushrooms: mushrooms drop on marked spots, shake and puff spore clouds. Touching a mushroom or standing in a cloud
//                  hurts a little and fills the shock meter (the Lightning Giant's, reused): full, she is paralysed a moment.
//   crabErupt      Mushroom Eruptions: mushrooms swell up out of marked ground and burst; when the dust settles, Mushroom Guys walk out
//                  (minor minions: capped, paying nothing, gone when the crab dies).
// When the crab dies the fish flees: it lifts off its back and flies away (it is the crab's partner, never a separate kill).
//
// Bounded for the phone (CRAB.caps): every pool is allocated once on the crab (e.crabFx); nothing is allocated per frame. Every choice is
// hashed from stable ids (its id, its move count, the fish's sortie count): no Math.random. A reload resumes no move (resetCrabRuntime):
// a held Wayfarer is let go on its next frame (the grab's guard), the fish is back on its back, its hazards are gone.
//
// The pose contract the art reads (never timing):
//   e.crabPose: null | "pincerWind" | "pincer" | "grappleWind" | "grapple" | "pull" | "spoutWind" | "spout" | "scuttleWind" | "scuttle" |
//     "grabWind" | "grabReach" | "grabHold" | "grabToss" | "grab2Wind" | "grab2Hold" | "grab2Slam" | "railWind" | "railShoot" | "rail" |
//     "slamWind" | "slam" | "recover"; e.crabSlamBoth (a slam with both claws);
//   e.crabSide (-1 the left claw, 1 the right: the claw a strike or a one-pincer grab uses), e.crabClaw (0 down .. 1 raised high),
//   e.crabOpen (0 shut .. 1 wide), e.crabHeading { x, y } (where its eyes look), e.crabWalk (tiles walked: the gait), e.crabSlam (0 .. 1:
//   a two-claw slam's swing down), e.crabFx (the pools; e.crabFx.fish: the fish's mode, place and height).
import { hashSeed } from "./random.js?v=r1261-a644bbef5f45";
// (It imports nothing else: the save code and the pack both import it, and the world's modules import those.)

const TAU = Math.PI * 2;
export const CRAB_KIND = "landCrab";
export const MUSHROOM_GUY = "mushroomGuy";
// Its power (Tim: "about the same as one of the margin wardens"): a Margin Warden is an elite at `revenantShare` of a Gate Revenant's
// health and damage for this Wayfarer (marginalia.ts RULES.warden; game.ts makes it so); the crab takes `hpShare` / `damageShare` of a
// Margin Warden's (game.ts hands tuneLandCrab the Revenant and the wardens' share). Below ring 100 it is tuned to the Wayfarer alone,
// phased in to its region by ring 150 (game.ts regionalScale, the beasts' ramp). Tim's review (2026-12-10: "we can increase the crab's damage
// a little bit"): its blows take `damageShare` (+22%) of a Margin Warden's damage; its health stays one Warden's.
export const CRAB_PROFILE = Object.freeze({ name: "The Land Crab", hpShare: 1, damageShare: 1.22, speed: 1.05, attackGap: .35, staggerResistance: .9 });
// Where it turns up (a lightweight spawner, as the Triceratops herds: monster-pack.ts TRICERATOPS_HERDS): a section first seen from
// `version` on (its atlas entry pins `landCrabVersion`; ground seen before never gains one) at least `minDepth` sections from Ember
// Refuge holds one at `perThousand` ‰, and a second beside it at `secondPerThousand` ‰ of those. Each on dry land or beach (never water,
// shallows or a bog: `water`), on a 3 × 3 patch of open level ground `fromEdge` tiles in from the edges, `apart` tiles from the other,
// `clearOf` tiles from objects and other spawns, on a stretch of dry ground at least `room` tiles big (room to fight it on land; the
// world's spawn settling never moves it: game.ts coherenceKeeps). Never in a settlement, hamlet, far domain, great building, keep, Pentagon or the sky.
export const LAND_CRABS = Object.freeze({ version: 1, perThousand: 55, secondPerThousand: 300, minDepth: 5, fromEdge: 4, apart: 8, clearOf: 2.5, room: 90, max: 2,
  // landscape.ts DEEP_WATER (its copy here: a test holds them equal), then the shallow and boggy kinds
  deep: Object.freeze(["ocean", "deepOcean", "lakeWater", "swampWater", "toxicWater"]),
  wet: Object.freeze(["shallows", "mireWater", "toxicMire", "river", "dungeonWater", "oasisPool", "lakeIce", "toxicBog", "tidePool", "brinePool", "wateringHole", "mistPool", "reefFlat"]), get water() { return [...this.deep, ...this.wet]; } });
let WATER = null; const waterKinds = () => (WATER ||= new Set(LAND_CRABS.water));
export const CRAB = {
  version: 1,
  turn: 3.2, /* radians a second it turns toward the Wayfarer between moves */
  caps: { anchors: 2, mushrooms: 6, clouds: 4, blooms: 3, stabs: 8, bursts: 10, guys: 3, bolts: 8, slams: 2 },
  // Its body: `feet` knife feet a side, `spread` tiles out from its middle (× its scale), fanned `pitch` tiles apart along it (front to back).
  // Its gait: alternating legs (each leg out of step with its neighbours and with its partner across), `gait` radians a tile walked,
  // each foot swinging `stride` tiles (× its scale) along it.
  body: { feet: 4, spread: 1.05, pitch: .3, gait: 7, stride: .08 },
  // Knife Feet (Tim: "its feet ALWAYS hurt"): whenever it has moved more than `minStep` tiles this frame, the Wayfarer within `r` (+ her
  // own .2) of a foot takes `share` of its damage (`dashShare` while it dashes); at most once every `cooldown` s, so it is never a drain.
  feet: { r: .28, share: .12, dashShare: .45, cooldown: .8, minStep: .004 },
  // 1. Pincer Strikes: `strikes` jabs `every` s apart (left, then right), each on a spot `reach` tiles before its shell and `aside` tiles
  // to that claw's side, `r` round, `share` of the move's damage. Its claws' shoulders stand `side` tiles out (× its scale).
  pincer: { strikes: 2, every: .42, reach: .55, aside: .35, side: .45, r: .62, share: 1 },
  // 2. Grapple Pincers: `twoChance` % (hashed) shoot two pincers `spread` radians apart, else one; each lands `past` tiles past the
  // Wayfarer (at least `min`, at most `range` from the crab; shortened onto land if it would land in water); `flight` s in the air;
  // the cables then crackle `charge` s before it hauls itself along them at `pullSpeed` tiles a second (to the first, then the second).
  // A cable (live from the charge on) hurts `cable.share` within `cable.r`, at most once every `cable.tick` s; its body hauled along
  // hurts `body.share` within `body.r` of its shell, once a haul.
  grapple: { twoChance: 50, spread: .7, past: 1.5, min: 3, range: 7.5, flight: .3, charge: .9, pullSpeed: 8.5, cable: { r: .3, share: .22, tick: .5 }, body: { r: .45, share: 1.15 } },
  // 3. Water Spout: a jet along a lane `width` wide up to `range` tiles (to the first wall), `jet` s long, hitting once (`push` tiles back);
  // where it ends a spout bursts up `column.r` round, `column.share`, once, `column.life` s.
  spout: { range: 7.5, width: .8, jet: .6, push: 1.1, column: { r: .85, share: .55, life: .9 } },
  // 4. Crab-walk Dash: side-on, `dist` tiles along a lane `width` wide in `time` s; the dash's feet (Knife Feet at their dash share) and
  // a stab mark every `stabEvery` s along its way (drawn only).
  scuttle: { dist: 5.5, width: 1.1, time: .5, stabEvery: .07 },
  // 5. One-Pincer Grab: a lane `reach` long, `width` either side of its line, from the front of its shell; the claw shoots out over `lunge` s.
  // Caught: lifted for `lift` s, `cuts` cuts `every` s apart (each `share` of the move's damage), then tossed `toss` tiles (to land, or
  // shorter) over `flight` s, hurt `land` on landing and knocked down `knock` s. Each attack or dodge press takes `mash` s off what is
  // left of the hold (down to `floor`); left at nothing before the last cut, she slips free (no toss). The hold's backstop: `guard` s more.
  grabOne: { reach: 3.1, width: .7, lunge: .26, lift: .45, cuts: 3, every: .45, share: .3, toss: 4.5, flight: .45, land: .9, knock: .7, mash: .22, floor: .4, guard: .8, whiff: .5 },
  // 6. Two-Pincer Grab: close only (within `close` tiles of its shell, CRAB_ATTACKS range too): a circle `r` round `reach` before it.
  // Caught: lifted `lift` s, `cuts` cuts `every` s apart (`share` each), `slams` slams `slamEvery` s apart (`slamShare` each), then
  // dropped (`drop` share) and knocked down `knock` s. Mashed out before the slams, she slips free.
  grabTwo: { reach: 1.05, r: .9, lift: .4, cuts: 2, every: .42, share: .25, slams: 2, slamEvery: .55, slamShare: .5, drop: .2, knock: .9, mash: .22, floor: .4, guard: .8, whiff: .4 },
  // 7. Pincer Rail (Tim, 2026-12-10 review): `twoChance` % (hashed) shoot both pincers, else one. The first flies along the Wayfarer's
  // bearing turned by one of `aims` (hashed), the second turned from the first by one of `turns` (hashed: opposite, a right angle either
  // way, wide or narrow). Each arm is `reach` tiles, clamped back in `step`s to the last dry land on its line (never into water); an arm
  // shorter than `min` is dropped (both dropped: no rail). The rail is pincer A, its start point, pincer B. The pincers fly `flight` s,
  // the rail crackles `charge` s, then it rides the rail at `speed` tiles a second: out to A first, then `passes` (hashed, from..to) end
  // to end, turning at the corner. At each end it stops `end.fuse` s (a marked ring, `end.r`, and `end.bolts` marked bolt lanes
  // `end.boltLen` long, `end.boltWidth` either side, turned by a hashed angle) and bursts: `end.share` once if she is in the ring or a
  // lane. The live rail hurts `cable.share` within `cable.r` (once every `cable.tick` s); its body riding hurts `body.share` within
  // `body.r` of its shell, once a run. Its pincers snap back over `reel` s.
  rail: { twoChance: 65, aims: [0, .35, -.35], turns: [Math.PI, Math.PI / 2, -Math.PI / 2, 2.2, -2.2], reach: 5.5, min: 2.2, step: .35, flight: .3, charge: .55, speed: 9.5,
    passes: [1, 3], reel: .25, cable: { r: .3, share: .2, tick: .5 }, body: { r: .45, share: .9 }, end: { fuse: .35, r: 1.3, share: .85, bolts: 6, boltLen: 3.2, boltWidth: .32, boltLife: .4 } },
  // 8. Ground Slam: `twoChance` % (hashed) slam with both claws, else one. Each claw comes down on a ring `r` round, `reach` tiles before
  // its shell and `aside` to its side, for `share` of the move's damage; a shockwave runs out from each to `wave.r` at `wave.speed`
  // tiles a second, its front `wave.width` thick, hitting `wave.share` once (one hit a slam: the rings and both waves share it).
  slam: { twoChance: 45, reach: .95, aside: .55, r: .85, share: 1, wave: { r: 3.2, speed: 6.5, width: .45, share: .45 } },
  // Captain Mushroom: rides `ride` tiles up on its back; after `first` s of the fight, a sortie every `every` (+ up to `jitter`, hashed)
  // s: it hops off (`hop` s), flies at `speed` tiles a second (at most `reach` s) to `over` tiles above a spot `offset` tiles short of the
  // Wayfarer, does its move, and flies home. `fly` tiles up while it flies; when the crab dies it flees up and away over `flee` s.
  // Its hops off and back on are arcs: `arc` tiles above the straight line up or down, `hopOut` tiles forward over the crab's head.
  fish: { ride: .75, fly: 1.6, first: 4, every: 9, jitter: 4, hop: .35, speed: 5.5, reach: 2.6, offset: 1.2, act: .9, land: .35, flee: 1.8, arc: .45, hopOut: .7 },
  // Spore Mushrooms: `drops` mushrooms, `every` s apart, onto spots `spread` tiles round the Wayfarer (the first on her); each is marked
  // `warn` s as it falls, shakes `shake` s, then puffs a cloud `cloud.r` round for `cloud.life` s and stays `life` s. Touching one hurts
  // `touch` share (once every `tick` s); a cloud `cloud.share` a tick. Each landed touch or tick is one pip on the shock meter; `pips`
  // paralyse her for `paralyse` s (game.ts: the Lightning Giant's meter, its own decay).
  spores: { drops: 3, every: .22, spread: 1.7, warn: .75, shake: .9, life: 6, r: .38, touch: .18, tick: .5, cloud: { r: 1.25, life: 3.6, share: .1 }, pips: 3, paralyse: 1.3 },
  // Mushroom Eruptions: `blooms` spots (the first on the Wayfarer, the rest `spread` tiles round her) swell up out of the ground for
  // `grow` s (marked), then burst `r` round (`share` of the move's damage, once); `settle` s later, while fewer than CRAB.caps.guys of its
  // Mushroom Guys stand, `guys` of them walk out of the first bloom.
  erupt: { blooms: 3, spread: 2, grow: 1.15, r: 1.2, settle: .7, guys: 2 },
  // A Mushroom Guy: `hpShare` / `damageShare` of the crab's numbers; it goes after `life` s, or with the crab; it pays nothing.
  guy: { hpShare: .035, damageShare: .3, life: 30 },
  text: {
    grabOne: "A great claw snaps shut round you and lifts you off your feet!",
    grabTwo: "Both claws close on you; you are lifted, and they begin to scissor!",
    slipped: "You wrench free of the claw!",
    toss: "It flings you away!",
    slam: "It slams you down into the ground!",
    paralysed: "The spores seize your limbs: you cannot move!",
    guys: "The dust settles, and little Mushroom Guys come walking out of it.",
    flee: "Captain Mushroom lifts off the fallen crab's back and flies away.",
  },
};
// The moves (spread into monster-pack.ts ATTACK_MODULES). Times are seconds; `damage` multiplies its damage. The big hits (either grab,
// the haul along the cables, the spout's jet) take a third of a strong build's health or more; the rest chip. The fish's two moves and
// the feet are on their own clocks (`scheduled`: the brain never picks them; their damage multipliers are read from here).
export const CRAB_ATTACKS = {
  crabPincer: { id: "crabPincer", name: "Pincer Strikes", range: [0, 2.3], cooldown: 3.5, windup: .55, active: 1.1, recover: .5, damage: .5, tags: ["melee"], text: "Its claws draw back, then jab twice, left and right; each spot is marked a beat before the claw lands. Step back or roll out to its side." },
  crabGrapple: { id: "crabGrapple", name: "Grapple Pincers", range: [2.5, 8], cooldown: 10, windup: 1, active: 4, recover: .6, damage: 1, tags: ["ground", "shock"], text: "It shoots one or two pincers into the ground on cables (where they land and the cable lines are marked), electrifies them and hauls itself along them. Keep off the cables, and out of its path." },
  crabSpout: { id: "crabSpout", name: "Water Spout", range: [2, 7.5], cooldown: 8, windup: .8, active: .9, recover: .6, damage: 1, tags: ["ranged", "water"], text: "It rears and jets water from its mouth along the marked lane; a spout bursts from the ground where the jet ends. Roll out of the lane." },
  crabScuttle: { id: "crabScuttle", name: "Crab-walk Dash", range: [1.5, 7], cooldown: 6.5, windup: .6, active: .7, recover: .5, damage: 1, tags: ["melee", "dash"], text: "It turns side-on and dashes sideways along the marked lane, its knife feet stabbing the ground. Get out of the lane." },
  crabGrabOne: { id: "crabGrabOne", name: "One-Pincer Grab", range: [1.2, 3.3], cooldown: 11, windup: .8, active: 4.5, recover: .8, damage: 1, tags: ["grab", "melee"], text: "One claw reaches across the marked lane. Caught, you are held up and cut at, then tossed. Mash to slip free before the toss." },
  crabGrabTwo: { id: "crabGrabTwo", name: "Two-Pincer Grab", range: [0, 1.9], cooldown: 12, windup: .75, active: 4.5, recover: .8, damage: 1, tags: ["grab", "melee"], text: "Close in, both claws open round the marked circle. Caught, you are cut at and slammed down twice. Mash to slip free before the slams." },
  crabRail: { id: "crabRail", name: "Pincer Rail", range: [1.5, 8], cooldown: 13, windup: 1.1, active: 12, recover: .7, damage: 1, tags: ["ground", "shock", "dash"], text: "It shoots its pincers out on cables, one or both, at any angle; pincer to pincer the cable becomes an electrified rail (marked) and it rides it fast, back and forth, bursting with lightning at each end (the ring and the bolts are marked). Keep off the rail and out of the marks." },
  crabSlam: { id: "crabSlam", name: "Ground Slam", range: [0, 2.6], cooldown: 7, windup: .85, active: .9, recover: .6, damage: .9, tags: ["melee", "ground"], text: "One or both claws rise and slam into the marked rings; a shockwave runs out from each. Roll out of the rings, and over the wave." },
  crabSpores: { id: "crabSpores", name: "Spore Mushrooms", range: [0, 99], cooldown: 999, windup: .75, recover: .1, damage: 1, scheduled: true, tags: ["ground", "spores"], text: "Captain Mushroom drops mushrooms on marked spots; they shake and puff spore clouds. Touching them, or standing in the clouds, hurts and paralyses." },
  crabErupt: { id: "crabErupt", name: "Mushroom Eruptions", range: [0, 99], cooldown: 999, windup: 1.15, recover: .1, damage: .8, scheduled: true, tags: ["ground", "summon"], text: "Captain Mushroom makes mushrooms swell up out of marked ground and burst; Mushroom Guys walk out of the dust." },
  crabFeet: { id: "crabFeet", name: "Knife Feet", range: [0, 0], cooldown: 999, windup: .1, recover: .1, damage: 1, scheduled: true, tags: ["melee"], text: "Its legs end in knife points: wherever it moves, they stab the ground. Do not stand under or beside its feet." },
  mushroomButt: { id: "mushroomButt", name: "Cap Butt", range: [0, 1.5], cooldown: 1.8, windup: .5, recover: .6, damage: 1, los: true, tags: ["melee"], text: "A Mushroom Guy ducks its cap and butts you." },
};
export const CRAB_MOVES = ["crabPincer", "crabGrapple", "crabSpout", "crabScuttle", "crabGrabOne", "crabGrabTwo", "crabRail", "crabSlam"];
export const CRAB_GRABS = ["crabGrabOne", "crabGrabTwo"];

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installCrabKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
export const isCrab = (e) => e?.kind === CRAB_KIND;
export function crabHeading(e) { const h = e.crabHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.crabHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.crabHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = crabHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = crabHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); face(e, Math.cos(a), Math.sin(a)); }
const radiusOf = (e) => K ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38);
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (CRAB_ATTACKS[id]?.damage ?? 1)) * share));
const A_ = (id) => CRAB_ATTACKS[id];
function hit(e, w, n, id, opts = null) { return !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id }); }
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return hyp(px - (ax + vx * t), py - (ay + vy * t)); }
function laneDist(px, py, x, y, ux, uy, len) { const along = (px - x) * ux + (py - y) * uy; if (along < -.3 || along > len + .3) return Infinity; return Math.abs((px - x) * -uy + (py - y) * ux); }
// Dry land it may stand on (the game's own test when it hands one: water, shallows and bogs are never land; else open ground).
const land = (w, x, y) => (!w.crabLand || w.crabLand(x, y)) && (!w.open || w.open(x, y));
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) { const dx = ux * dist / n, dy = uy * dist / n; if (!land(w, e.x + dx, e.y + dy) || !w.move(e, dx, dy)) return false; } return true; }
// Whether a tile kind (and its flags) is water to the crab (pure; the spawner's and the game's step test).
export const crabWaterTile = (t) => !t || !!t.water || waterKinds().has(t.kind) || !!t.pit || !!t.chasm;
// Whether a creature standing at (x, y) has only dry land under its footprint (the footprint game.ts footprintOpen uses).
export function crabLandAt(map, width, x, y) {
  const tiles = map?.tiles; if (!tiles || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  const height = tiles.length / width, x0 = Math.floor(x + .24), x1 = Math.floor(x + .76 - 1e-6), y0 = Math.floor(y + .5), y1 = Math.floor(y + .88 - 1e-6);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false; if (crabWaterTile(tiles[ty * width + tx])) return false; }
  return true;
}

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function crabPools(e) {
  if (e.crabFx && e.crabFx.v === CRAB.version && e.crabFx.rail) return e.crabFx;
  const C = CRAB.caps;
  e.crabFx = {
    v: CRAB.version, clock: 0, footAt: -1e9, slamHit: -1, lx: Number(e.x) || 0, ly: Number(e.y) || 0, moving: 0, dashing: false, sorties: 0, guysMade: 0, feetHits: 0,
    // a grapple pincer: where it lands, its head in flight (hx, hy), whether its cable is live, reached; `cableAt` its last cable hit
    anchors: pool(C.anchors, () => ({ on: false, x: 0, y: 0, hx: 0, hy: 0, live: false, set: false, reached: false, cableAt: -1e9 })),
    // a spore mushroom: falling (`warn` left), then shaking, puffing; `t` its age once down, `touchAt` its last touch
    mushrooms: pool(C.mushrooms, () => ({ on: false, x: 0, y: 0, warn: 0, total: 0, t: 0, life: 0, puffed: false, touchAt: -1e9, dmg: 0 })),
    // a spore cloud
    clouds: pool(C.clouds, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, tickAt: -1e9, dmg: 0 })),
    // a mushroom eruption: swelling (`grow` left of `total`), burst, settling; `lead`: the bloom the Guys walk out of
    blooms: pool(C.blooms, () => ({ on: false, x: 0, y: 0, grow: 0, total: 0, burst: false, settle: 0, lead: false, dmg: 0 })),
    // a knife foot's stab mark (drawn only)
    stabs: pool(C.stabs, () => ({ on: false, x: 0, y: 0, t: 0, life: 0 })),
    // drawn only: 0 an impact, 1 a splash, 2 sparks, 3 a spore puff, 4 a burst of earth
    bursts: pool(C.bursts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 })),
    // a lightning bolt of a rail's end burst (drawn only): from (x, y) along angle `a`, `len` long
    bolts: pool(C.bolts, () => ({ on: false, x: 0, y: 0, a: 0, len: 0, t: 0, life: 0 })),
    // a Ground Slam's ring (marked from the wind-up, `down` once it lands) and its shockwave (`front` tiles out); `seq` the slam it is of
    slams: pool(C.slams, () => ({ on: false, x: 0, y: 0, r: 0, down: false, front: 0, t: 0, seq: 0 })),
    // the Pincer Rail: pincer A (ax, ay), the start point (sx, sy), pincer B (bx, by; `two`), the arms' lengths (la, lb); the pincers' heads in
    // flight (hax.. hby); `u` where it rides (0 at A, la at the start, la + lb at B), `goal` the end it rides to, `ends` the ends reached
    // and `plan` how many it will reach; `stage`; `k` its clock; `live` the cable; the next end's burst angle `boltA`
    rail: { on: false, two: false, ax: 0, ay: 0, sx: 0, sy: 0, bx: 0, by: 0, la: 0, lb: 0, hax: 0, hay: 0, hbx: 0, hby: 0, u: 0, goal: 0, ends: 0, plan: 0, stage: "", k: 0, live: false, cableAt: -1e9, bodyHit: false, boltA: 0 },
    // the jet's spout column where it ends
    column: { on: false, x: 0, y: 0, r: 0, t: 0, life: 0, hit: false, dmg: 0 },
    // Captain Mushroom: mode "ride" | "hop" | "fly" | "act" | "home" | "land" | "flee" | "gone"; where it is (x, y), how high (z), which way it
    // looks (ax, ay), its clock in this mode (t), when it next sorties (next, s of the fight), what it does (move), its drops so far
    fish: { mode: "ride", x: Number(e.x) || 0, y: Number(e.y) || 0, z: CRAB.fish.ride, ax: 1, ay: 0, t: 0, next: CRAB.fish.first, move: "", n: 0, tx: 0, ty: 0, fromX: 0, fromY: 0, fromZ: 0 },
  };
  return e.crabFx;
}
function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
export function crabLive(e, kind) { const F = e?.crabFx, L = F?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on) n++; return n; }
export function clearCrabPools(e) { const F = e.crabFx; if (!F) return; for (const k of ["anchors", "mushrooms", "clouds", "blooms", "stabs", "bursts", "bolts", "slams"]) for (const q of F[k] || []) { q.on = false; if ("live" in q) { q.live = false; q.set = false; q.reached = false; } } F.column.on = false; if (F.rail) { F.rail.on = false; F.rail.live = false; F.rail.stage = ""; } }
function burst(e, x, y, r, kind, total = .45) { const q = take(crabPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }
// The pose contract's resting values.
export const crabPoseDefaults = () => ({ crabPose: null, crabSide: 1, crabClaw: 0, crabOpen: 0, crabSlam: 0, crabSlamBoth: false, crabWalk: 0, crabHolding: false, crabGrabLeft: 0, crabGrabTotal: 0, crabMash: 0, crabTossZ: 0 });
// A reload: no move, hazard or sortie resumes (pools cleared; the fish back on its back); its heading and walk are kept. Whatever it held
// is let go on its next frame (crabFrame: the grab's guard).
export function resetCrabRuntime(e) {
  const walk = Number(e.crabWalk) || 0; Object.assign(e, crabPoseDefaults(), { crabWalk: walk }); clearCrabPools(e);
  if (e.crabFx) { const f = e.crabFx.fish; f.mode = e.dead ? "gone" : "ride"; f.t = 0; f.z = CRAB.fish.ride; f.next = CRAB.fish.first; f.move = ""; e.crabFx.lx = Number(e.x) || 0; e.crabFx.ly = Number(e.y) || 0; e.crabFx.dashing = false; }
  e.untargetable = false; return e;
}
// Where the i-th foot of a side (side -1 left, 1 right) stands now, into `out` (the hit test's and the art's).
export function crabFootAt(e, side, i, out) {
  const B = CRAB.body, h = crabHeading(e), k = Math.max(.6, Number(e.scale) || 1), along = (i - (B.feet - 1) / 2) * B.pitch * k * 2, step = Math.sin(crabStepPhase(e, side, i)) * B.stride * k;
  const fan = B.spread * k * (1 - .12 * Math.abs(i - (B.feet - 1) / 2)); // the middle legs reach farthest out
  out.x = e.x + h.x * (along + step) - h.y * side * fan; out.y = e.y + h.y * (along + step) + h.x * side * fan; return out;
}
// A foot's place in the gait (radians): alternating, each leg out of step with its neighbours and with its partner across. The art lifts
// a foot while the sine of this is above nothing (swinging forward), and plants it below.
export function crabStepPhase(e, side, i) { return (Number(e.crabWalk) || 0) * CRAB.body.gait + ((i + (side > 0 ? 1 : 0)) % 2) * Math.PI; }
const FOOT = { x: 0, y: 0 };

// ---------------------------------------------------------------- every frame: its pools, the feet, the fish
function tickPools(e, w, F) {
  const dt = w.dt, p = w.player, S = CRAB.spores, now = F.clock;
  for (const q of F.mushrooms) { if (!q.on) continue;
    if (q.warn > 0) { q.warn -= dt; if (q.warn <= 0) { q.t = 0; burst(e, q.x, q.y, .5, 4, .3); } continue; }
    q.t += dt; if (q.t >= q.life) { q.on = false; continue; }
    if (!q.puffed && q.t >= S.shake) { q.puffed = true; burst(e, q.x, q.y, .9, 3, .5); const c = take(F.clouds); if (c) { c.on = true; c.x = q.x; c.y = q.y; c.r = S.cloud.r; c.t = 0; c.life = S.cloud.life; c.tickAt = -1e9; c.dmg = Math.max(1, Math.ceil(q.dmg * S.cloud.share / S.touch)); } }
    if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= S.r + .22 && now - q.touchAt >= S.tick) { q.touchAt = now; if (hit(e, w, q.dmg, "crabSpores")) sporePip(e, w); } }
  for (const c of F.clouds) { if (!c.on) continue; c.t += dt; if (c.t >= c.life) { c.on = false; continue; }
    if (p.hp > 0 && hyp(p.x - c.x, p.y - c.y) <= c.r && now - c.tickAt >= S.tick) { c.tickAt = now; if (hit(e, w, c.dmg, "crabSpores")) sporePip(e, w); } }
  const Er = CRAB.erupt;
  for (const b of F.blooms) { if (!b.on) continue;
    if (b.grow > 0) { b.grow -= dt; if (b.grow <= 0) { b.burst = true; b.settle = Er.settle; burst(e, b.x, b.y, Er.r, 4, .55); if (p.hp > 0 && hyp(p.x - b.x, p.y - b.y) <= Er.r + .2) hit(e, w, b.dmg, "crabErupt"); w.shake?.(.08, .15); } continue; }
    b.settle -= dt; if (b.settle <= 0) { b.on = false; if (b.lead) callGuys(e, w, b.x, b.y); } }
  const C = F.column; if (C.on) { C.t += dt; if (!C.hit && p.hp > 0 && hyp(p.x - C.x, p.y - C.y) <= C.r + .2) { C.hit = true; hit(e, w, C.dmg, "crabSpout"); } if (C.t >= C.life) C.on = false; }
  for (const q of F.stabs) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  for (const q of F.bolts) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) q.on = false; }
  // a Ground Slam's shockwaves: out from where each claw came down; one hit a slam (its rings and both waves share it)
  const Wv = CRAB.slam.wave;
  for (const q of F.slams) { if (!q.on || !q.down) continue; q.t += dt; q.front = Wv.speed * q.t; if (q.front > Wv.r) { q.on = false; continue; }
    if (F.slamHit !== q.seq && p.hp > 0 && Math.abs(hyp(p.x - q.x, p.y - q.y) - q.front) <= Wv.width) { F.slamHit = q.seq; hit(e, w, dmg(e, "crabSlam", Wv.share), "crabSlam"); } }
}
// One landed spore: a pip on the shock meter (the game's; reused: the Lightning Giant's); full, she is paralysed a moment.
function sporePip(e, w) {
  const S = CRAB.spores, n = w.sporePip ? w.sporePip() : 0; if (!(n >= S.pips)) return false;
  w.sporeReset?.(); w.stun?.(S.paralyse); w.crabParalysed?.(S.paralyse); w.say?.(CRAB.text.paralysed); return true;
}
// Knife Feet: moving, its feet hurt her under or beside them (one blow every CRAB.feet.cooldown s at most).
function tickFeet(e, w, F) {
  const Ft = CRAB.feet, p = w.player, moved = hyp(e.x - F.lx, e.y - F.ly); F.lx = e.x; F.ly = e.y; F.moving = moved;
  if (moved > 1e-6 && moved < 2) e.crabWalk = (Number(e.crabWalk) || 0) + moved;
  if (!(moved > Ft.minStep) || !(p.hp > 0) || F.clock - F.footAt < Ft.cooldown) return;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < CRAB.body.feet; i++) { crabFootAt(e, side, i, FOOT);
    if (hyp(p.x - FOOT.x, p.y - FOOT.y) > Ft.r + .2) continue;
    F.footAt = F.clock; if (hit(e, w, dmg(e, "crabFeet", F.dashing ? Ft.dashShare : Ft.share), "crabFeet")) { F.feetHits++; burst(e, FOOT.x, FOOT.y, .35, 0, .25); } return; }
}
// The Mushroom Guys it called (bounded: the area's list is at most 32).
export function crabGuys(e, enemies) { let n = 0; for (const q of enemies || []) if (q.crabOf === e.id && !q.dead) n++; return n; }
function endGuy(q) { q.hp = 0; q.dead = true; q.noRewards = true; q.rewarded = true; }
export function clearCrabGuys(e, enemies) { for (const q of enemies || []) if (q.crabOf === e.id && !q.dead) endGuy(q); }
function callGuys(e, w, x, y) {
  const E = CRAB.erupt, G = CRAB.guy; if (!w.spawnMinion) return 0; let made = 0;
  for (let i = 0; i < E.guys; i++) { if (crabGuys(e, w.enemies) >= CRAB.caps.guys || (w.enemies?.length || 0) >= 30) break;
    const F = crabPools(e), a = frac(`${e.id}:crab-guy:${F.guysMade}`) * TAU, gx = x + Math.cos(a) * .6, gy = y + Math.sin(a) * .6, ok = land(w, gx, gy);
    const c = w.spawnMinion(e, MUSHROOM_GUY, ok ? gx : x, ok ? gy : y, F.guysMade); F.guysMade++; if (!c) continue;
    const hp = Math.max(1, Math.round((Number(e.maxHp) || 1) * G.hpShare));
    Object.assign(c, { crabOf: e.id, crabLife: G.life, hp, maxHp: hp, damage: Math.max(1, Math.round((Number(e.damage) || 1) * G.damageShare)), noRewards: true, aggro: true, threatRing: e.threatRing });
    made++; }
  if (made) w.say?.(CRAB.text.guys); return made;
}
// A Mushroom Guy's own frame (monster-pack.ts, before the shared brain): it goes when its time is up or its crab is gone. True: spent.
export function mushroomGuyTick(e, w) {
  if (e.dead) return true; if (!(w.dt > 0)) return false;
  e.crabLife = (Number(e.crabLife) || CRAB.guy.life) - w.dt;
  let crab = null; for (const q of w.enemies || []) if (q.id === e.crabOf) { crab = q; break; }
  if (e.crabLife <= 0 || !crab || crab.dead) { endGuy(e); return true; }
  return false;
}

// Captain Mushroom's sortie: ride, hop off, fly over her, drop or raise mushrooms, fly home, hop on. Fleeing when the crab dies.
const fishChoice = (e, n) => hashSeed(`${e.id}:crab-fish:${n}`) % 2 ? "erupt" : "spores";
export const crabFishMove = fishChoice;
function rideSpot(e, out) { const h = crabHeading(e), k = Math.max(.6, Number(e.scale) || 1); out.x = e.x - h.x * .22 * k; out.y = e.y - h.y * .22 * k; return out; }
const RIDE = { x: 0, y: 0 };
function tickFish(e, w, F) {
  const f = F.fish, Fi = CRAB.fish, dt = w.dt, p = w.player; f.t += dt;
  if (f.mode === "gone") return;
  if (f.mode === "flee") { f.z += dt * 2.2; f.x += f.ax * dt * 4; f.y += f.ay * dt * 4; if (f.t >= Fi.flee) f.mode = "gone"; return; }
  rideSpot(e, RIDE);
  const steer = (tx, ty, tz) => { const dx = tx - f.x, dy = ty - f.y, d = hyp(dx, dy), step = Fi.speed * dt; if (d > 1e-6) { f.ax = dx / d; f.ay = dy / d; } if (d <= step) { f.x = tx; f.y = ty; } else { f.x += dx / d * step; f.y += dy / d * step; } f.z += (tz - f.z) * Math.min(1, dt * 6); return d <= step; };
  if (f.mode === "ride") { f.x = RIDE.x; f.y = RIDE.y; f.z = Fi.ride; const h = crabHeading(e); f.ax = h.x; f.ay = h.y;
    if (!e.aggro || !(p.hp > 0) || e.crabHolding || w.held?.(e)) return; f.next -= dt; if (f.next > 0) return;
    f.n++; F.sorties++; f.move = fishChoice(e, f.n); f.mode = "hop"; f.t = 0; f.fromX = f.x; f.fromY = f.y; return; }
  // hopping off: an arc up and forward over the crab's head
  if (f.mode === "hop") { const u = Math.min(1, f.t / Fi.hop), h = crabHeading(e); f.x = f.fromX + h.x * Fi.hopOut * u; f.y = f.fromY + h.y * Fi.hopOut * u; f.ax = h.x; f.ay = h.y;
    f.z = Fi.ride + (Fi.fly - Fi.ride) * u + Math.sin(Math.PI * u) * Fi.arc; if (f.t >= Fi.hop) { f.mode = "fly"; f.t = 0; } return; }
  if (f.mode === "fly") { const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1, tx = p.x - dx / d * Fi.offset, ty = p.y - dy / d * Fi.offset;
    if (steer(tx, ty, Fi.fly) || f.t >= Fi.reach) { f.mode = "act"; f.t = 0; f.tx = p.x; f.ty = p.y; f.ax = dx / d; f.ay = dy / d; startFishMove(e, w, F, f); } return; }
  if (f.mode === "act") { f.z = Fi.fly + Math.sin(f.t * 9) * .08; if (f.t >= Fi.act) { f.mode = "home"; f.t = 0; } return; }
  // flying home to a point over its head, then an arc down onto its back
  if (f.mode === "home") { const h = crabHeading(e); if (steer(RIDE.x + h.x * Fi.hopOut, RIDE.y + h.y * Fi.hopOut, Fi.ride + .6) || f.t >= Fi.reach * 2) { f.mode = "land"; f.t = 0; f.fromX = f.x; f.fromY = f.y; f.fromZ = f.z; } return; }
  if (f.mode === "land") { const u = Math.min(1, f.t / Fi.land), v = u * u * (3 - 2 * u); f.x = f.fromX + (RIDE.x - f.fromX) * v; f.y = f.fromY + (RIDE.y - f.fromY) * v; f.z = f.fromZ + (Fi.ride - f.fromZ) * u + Math.sin(Math.PI * u) * Fi.arc * .6;
    const dx = RIDE.x - f.fromX, dy = RIDE.y - f.fromY, m = hyp(dx, dy); if (m > .05) { f.ax = dx / m; f.ay = dy / m; }
    if (f.t >= Fi.land) { f.mode = "ride"; f.t = 0; f.z = Fi.ride; f.next = Fi.every + frac(`${e.id}:crab-fish-gap:${f.n}`) * Fi.jitter; } }
}
// The fish's move, as it reaches her: spore mushrooms dropped on marked spots, or eruptions marked round her.
function startFishMove(e, w, F, f) {
  if (f.move === "erupt") {
    const Er = CRAB.erupt, n = dmg(e, "crabErupt"); let k = 0;
    for (let i = 0; i < Er.blooms; i++) { const b = take(F.blooms); if (!b) break; const a = frac(`${e.id}:crab-bloom:${f.n}:${i}`) * TAU, r = i ? Er.spread * (.6 + .4 * frac(`${e.id}:crab-bloom-r:${f.n}:${i}`)) : 0, x = f.tx + Math.cos(a) * r, y = f.ty + Math.sin(a) * r;
      if (i && !land(w, x, y)) continue; b.on = true; b.x = x; b.y = y; b.grow = b.total = Er.grow; b.burst = false; b.settle = 0; b.lead = k === 0; b.dmg = n; k++; }
    return k; }
  const S = CRAB.spores, n = dmg(e, "crabSpores", S.touch); let k = 0;
  for (let i = 0; i < S.drops; i++) { let q = take(F.mushrooms); if (!q) { q = F.mushrooms[0]; for (const z of F.mushrooms) if (z.warn <= 0 && z.t > q.t) q = z; } // the oldest down gives way
    const a = frac(`${e.id}:crab-spore:${f.n}:${i}`) * TAU, r = i ? S.spread * (.55 + .45 * frac(`${e.id}:crab-spore-r:${f.n}:${i}`)) : 0, x = f.tx + Math.cos(a) * r, y = f.ty + Math.sin(a) * r;
    if (i && !land(w, x, y)) continue; q.on = true; q.x = x; q.y = y; q.warn = q.total = S.warn + i * S.every; q.t = 0; q.life = S.life; q.puffed = false; q.touchAt = -1e9; q.dmg = n; k++; }
  return k;
}

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools, feet, fish, the grab's guard. True when its frame is spent.
export function crabFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = crabPools(e), holding = !!(s && CRAB_GRABS.includes(s.attack) && s.data?.caught && !s.data.done);
  if (w.held?.(e) && (!holding || e.dead || !(w.player.hp > 0))) letGo(e, s, w); // never held without its grab
  else if (holding && w.held && !w.held(e)) letGo(e, s, w); // and no grab without its hold (she fell, or the game let her go): its cuts stop
  if (e.dead) { if (e.crabHolding) letGo(e, s, w); if (F.fish.mode !== "flee" && F.fish.mode !== "gone") fishFlee(e, w, F); clearCrabPools(e); clearCrabGuys(e, w.enemies); F.clock += w.dt; tickFish(e, w, F); e.crabClaw = 0; e.crabOpen = 0; e.untargetable = false; return true; }
  if (!holding && e.crabHolding) { e.crabHolding = false; }
  if (!e.crabHeading) face(e, w.player.x - e.x, w.player.y - e.y);
  F.clock += w.dt;
  tickFeet(e, w, F); tickPools(e, w, F); tickFish(e, w, F);
  return false;
}
// The fish leaves: up and away from the fallen crab (drawn only; it is never a separate kill).
export function fishFlee(e, w, F = crabPools(e)) {
  const f = F.fish; if (f.mode === "flee" || f.mode === "gone") return false;
  const a = frac(`${e.id}:crab-flee`) * TAU; f.mode = "flee"; f.t = 0; f.ax = Math.cos(a); f.ay = Math.sin(a); if (f.z < CRAB.fish.ride) f.z = CRAB.fish.ride; w?.say?.(CRAB.text.flee); return true;
}
// Its hold ends: let go where she is (a mashed-out slip, its death, her fall, a reload). `push`: tiles she is pushed off.
function letGo(e, s, w, push = 0) {
  w.release?.(e); if (s?.data) s.data.done = true;
  if (push > 0 && w.player.hp > 0) { const p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; w.throwPlayer?.(e, { x: dx / m, y: dy / m }, push); }
  e.crabHolding = false; e.crabGrabLeft = 0; e.crabMash = 0; e.crabTossZ = 0; e.crabSlam = 0;
}
// The grab's hold: `e.crabGrabLeft` s left of `e.crabGrabTotal`; the presses the game counts while she is held (land-crab-hooks.ts
// crabGrabInput, into `e.crabMash`) each take `T.mash` s off, down to `T.floor` (as the King Cobra's). Runtime only.
function grabStart(e, seconds) { e.crabGrabLeft = seconds; e.crabGrabTotal = seconds; e.crabMash = 0; }
export function crabGrabTick(e, dt, T) {
  const n = Math.max(0, Math.floor(Number(e.crabMash) || 0)); e.crabMash = 0; let left = Number(e.crabGrabLeft) || 0;
  if (n > 0) left = Math.max(Math.min(left, T.floor), left - n * T.mash);
  e.crabGrabLeft = left = Math.max(0, left - Math.max(0, Number(dt) || 0)); return left;
}
// The natural length of each hold (no mashing): to the toss, to the drop.
export const grabOneHold = () => { const G = CRAB.grabOne; return G.lift + G.cuts * G.every + .05; };
export const grabTwoHold = () => { const G = CRAB.grabTwo; return G.lift + G.cuts * G.every + G.slams * G.slamEvery + .05; };

// ---------------------------------------------------------------- the moves
const pose = (e, name, claw = e.crabClaw, open = e.crabOpen) => { e.crabPose = name; e.crabClaw = claw; e.crabOpen = open; };
function clawShoulder(e, side, out) { const h = crabHeading(e), k = Math.max(.6, Number(e.scale) || 1), r = radiusOf(e); out.x = e.x + h.x * r * .55 - h.y * side * CRAB.pincer.side * k; out.y = e.y + h.y * r * .55 + h.x * side * CRAB.pincer.side * k; return out; }
const SH = { x: 0, y: 0 };
// The one-pincer grab's and the strikes' claw, and the grapple's count: hashed per move.
export const crabClawSide = (e, seq) => hashSeed(`${e?.id}:crab-claw:${seq}`) % 2 ? 1 : -1;
export const crabGrappleCount = (e, seq) => hashSeed(`${e?.id}:crab-grapple:${seq}`) % 100 < CRAB.grapple.twoChance ? 2 : 1;
function pincerSpot(e, side, out) { const P = CRAB.pincer, h = crabHeading(e), f = radiusOf(e) + P.reach; out.x = e.x + h.x * f - h.y * side * P.aside; out.y = e.y + h.y * f + h.x * side * P.aside; return out; }
// Where a grapple pincer may land along (ux, uy) from the crab, up to `len`: back toward the crab until it is on land (or null).
function anchorOn(e, w, ux, uy, len) { const G = CRAB.grapple; let L = Math.min(len, K ? K.rayLength(w, e, { x: ux, y: uy }, len) : len); for (; L >= G.min * .6; L -= .4) { const x = e.x + ux * L, y = e.y + uy * L; if (land(w, x, y)) return L; } return 0; }
export const CRAB_START = {
  crabPincer(e, s) { const d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; d.side = crabClawSide(e, s.seq); face(e, d.aim.x, d.aim.y); d.spot = pincerSpot(e, d.side, { x: 0, y: 0 }); s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: CRAB.pincer.r }; e.crabSide = d.side; pose(e, "pincerWind", .55, .8); },
  crabGrapple(e, s, w) {
    const G = CRAB.grapple, d = s.data, F = crabPools(e), p = w.player, dist = hyp(p.x - e.x, p.y - e.y), len = Math.max(G.min, Math.min(G.range, dist + G.past)), n = crabGrappleCount(e, s.seq), base = Math.atan2(d.aim.y, d.aim.x);
    s.windupTotal = s.t; d.stage = "mark"; d.k = 0; d.hit = false; d.n = 0; face(e, d.aim.x, d.aim.y);
    for (const q of F.anchors) { q.on = false; q.live = false; q.set = false; q.reached = false; }
    for (let i = 0; i < n; i++) { const a = n === 1 ? base : base + (i ? .5 : -.5) * G.spread, ux = Math.cos(a), uy = Math.sin(a), L = anchorOn(e, w, ux, uy, len); if (!(L > 0)) continue;
      const q = F.anchors[d.n++]; q.on = true; q.x = e.x + ux * L; q.y = e.y + uy * L; q.hx = e.x; q.hy = e.y; q.cableAt = -1e9; }
    const q0 = F.anchors[0]; s.tele = d.n ? { type: "lane", aim: { x: (q0.x - e.x) / (hyp(q0.x - e.x, q0.y - e.y) || 1), y: (q0.y - e.y) / (hyp(q0.x - e.x, q0.y - e.y) || 1) }, length: hyp(q0.x - e.x, q0.y - e.y), width: G.cable.r * 2 } : null;
    pose(e, "grappleWind", .9, .9); },
  crabSpout(e, s, w) { const S = CRAB.spout, d = s.data, len = K ? K.rayLength(w, e, d.aim, S.range) : S.range; d.len = len; d.hit = false; d.left = 0; s.windupTotal = s.t; face(e, d.aim.x, d.aim.y); s.tele = { type: "lane", aim: d.aim, length: len, width: S.width /* a lane's width is its half-width (monster-render.ts) */ }; pose(e, "spoutWind", .3, 0); },
  crabScuttle(e, s, w) { const Sc = CRAB.scuttle, d = s.data, len = Math.min(Sc.dist, K ? K.rayLength(w, e, d.aim, Sc.dist) : Sc.dist); d.len = len; d.hit = false; d.left = 0; d.stab = 0; d.side = crabClawSide(e, s.seq);
    face(e, -d.aim.y * d.side, d.aim.x * d.side); s.windupTotal = s.t; s.tele = { type: "lane", aim: d.aim, length: len + radiusOf(e), width: Sc.width }; pose(e, "scuttleWind", .2, 0); },
  crabGrabOne(e, s) { const G = CRAB.grabOne, d = s.data, r0 = radiusOf(e) * .55; d.side = crabClawSide(e, s.seq); face(e, d.aim.x, d.aim.y); d.from = { x: e.x + d.aim.x * r0, y: e.y + d.aim.y * r0 }; d.caught = false; d.done = false; d.lunge = 0; d.n = 0; d.t = 0; d.stage = "reach";
    s.windupTotal = s.t; e.crabSide = d.side; s.tele = { type: "lane", aim: d.aim, length: G.reach + radiusOf(e) * .55 + .3, width: G.width }; pose(e, "grabWind", .7, 1); },
  crabGrabTwo(e, s) { const G = CRAB.grabTwo, d = s.data, h = crabHeading(e), r = radiusOf(e); face(e, d.aim.x, d.aim.y); d.spot = { x: e.x + h.x * (r + G.reach), y: e.y + h.y * (r + G.reach) }; d.caught = false; d.done = false; d.n = 0; d.slams = 0; d.t = 0; d.stage = "reach";
    s.windupTotal = s.t; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: G.r }; pose(e, "grab2Wind", .9, 1); },
  crabRail(e, s, w) {
    const R = CRAB.rail, d = s.data, F = crabPools(e), r = F.rail, id = e.id, seq = s.seq, pick = (list, tag) => list[hashSeed(`${id}:crab-rail-${tag}:${seq}`) % list.length];
    s.windupTotal = s.t; face(e, d.aim.x, d.aim.y); d.none = false;
    let two = hashSeed(`${id}:crab-rail:${seq}`) % 100 < R.twoChance, a = Math.atan2(d.aim.y, d.aim.x) + pick(R.aims, "aim"), b = a + pick(R.turns, "turn");
    let la = railArm(e, w, Math.cos(a), Math.sin(a)), lb = two ? railArm(e, w, Math.cos(b), Math.sin(b)) : 0;
    if (la < R.min && lb >= R.min) { const t = a; a = b; b = t; la = lb; lb = 0; two = false; } // the first arm found no land: the other is the rail
    if (lb < R.min) { two = false; lb = 0; }
    if (la < R.min) { d.none = true; r.on = false; s.tele = null; pose(e, "recover", 0, 0); return; }
    Object.assign(r, { on: true, two, sx: e.x, sy: e.y, ax: e.x + Math.cos(a) * la, ay: e.y + Math.sin(a) * la, bx: two ? e.x + Math.cos(b) * lb : e.x, by: two ? e.y + Math.sin(b) * lb : e.y, la, lb,
      hax: e.x, hay: e.y, hbx: e.x, hby: e.y, u: la, goal: 0, ends: 0, plan: 1 + railPasses(e, seq), stage: "mark", k: 0, live: false, cableAt: -1e9, bodyHit: false, boltA: railBoltAngle(e, seq, 0) });
    s.tele = { type: "lane", aim: { x: Math.cos(a), y: Math.sin(a) }, length: la, width: R.cable.r + .2 };
    const h = crabHeading(e); e.crabSide = h.x * Math.sin(a) - h.y * Math.cos(a) >= 0 ? 1 : -1; // the claw on pincer A's side (one pincer: the one shot)
    pose(e, "railWind", .9, 1); },
  crabSlam(e, s) {
    const Sl = CRAB.slam, d = s.data, F = crabPools(e), h = crabHeading(e), f = radiusOf(e) + Sl.reach; face(e, d.aim.x, d.aim.y);
    d.both = hashSeed(`${e.id}:crab-slam:${s.seq}`) % 100 < Sl.twoChance; d.side = crabClawSide(e, s.seq); s.windupTotal = s.t;
    const sides = d.both ? [-1, 1] : [d.side]; let n = 0;
    for (const q of F.slams) q.on = false;
    for (const side of sides) { const q = F.slams[n++]; q.on = true; q.down = false; q.front = 0; q.t = 0; q.seq = s.seq; q.r = Sl.r; q.x = e.x + h.x * f - h.y * side * Sl.aside; q.y = e.y + h.y * f + h.x * side * Sl.aside; }
    s.tele = { type: "circle", x: F.slams[0].x, y: F.slams[0].y, radius: Sl.r }; e.crabSide = d.side; e.crabSlamBoth = d.both; pose(e, "slamWind", 1, .35); },
  mushroomButt(e, s) { s.tele = { type: "arc", aim: s.data.aim, radius: radiusOf(e) + 1.05, arc: 90 }; },
};
export const CRAB_RUN = {
  crabPincer(e, s, w) {
    const P = CRAB.pincer, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { d.next = 0; K.toPhase(s, "active", A_("crabPincer").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0, 0); return; }
    d.next -= w.dt;
    if (d.n < P.strikes && d.next <= 0) {
      if (hyp(p.x - d.spot.x, p.y - d.spot.y) <= P.r + .15) hit(e, w, dmg(e, "crabPincer", P.share), "crabPincer");
      burst(e, d.spot.x, d.spot.y, P.r, 0, .25); pose(e, "pincer", .45, .1); e.crabSide = d.side; d.n++; d.side = -d.side;
      turnToward(e, p.x, p.y, 6, .1); pincerSpot(e, d.side, d.spot);
      s.tele = d.n < P.strikes ? { type: "circle", x: d.spot.x, y: d.spot.y, radius: P.r } : null; d.next = P.every; }
    if (d.n >= P.strikes && d.next <= 0 || s.t <= 0) { s.tele = null; pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabPincer").recover); }
  },
  crabGrapple(e, s, w) {
    const G = CRAB.grapple, d = s.data, F = crabPools(e), p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { if (!d.n) { s.tele = null; pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabGrapple").recover); return; } d.stage = "shoot"; d.k = 0; s.tele = null; pose(e, "grapple", .8, .6); K.toPhase(s, "active", A_("crabGrapple").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0, 0); return; }
    d.k += w.dt;
    // the pincers fly out to their marks, then the cables crackle, then it hauls itself along them, one after the other
    if (d.stage === "shoot") { const u = Math.min(1, d.k / G.flight); for (const q of F.anchors) if (q.on) { q.hx = e.x + (q.x - e.x) * u; q.hy = e.y + (q.y - e.y) * u; }
      if (u >= 1) { for (const q of F.anchors) if (q.on) { q.set = true; q.live = true; burst(e, q.x, q.y, .55, 4, .35); } d.stage = "charge"; d.k = 0; } }
    else if (d.stage === "charge") { if (d.k >= G.charge) { d.stage = "pull"; d.k = 0; d.i = 0; d.hit = false; pose(e, "pull", .7, .5); } }
    else if (d.stage === "pull") { const q = F.anchors[d.i];
      if (!q || !q.on) { finishGrapple(e, s, F); return; }
      const dx = q.x - e.x, dy = q.y - e.y, m = hyp(dx, dy), step = G.pullSpeed * w.dt; face(e, dx, dy);
      const moved = m > .45 ? lurch(e, w, dx / m, dy / m, Math.min(step, m - .4)) : false;
      if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= radiusOf(e) + G.body.r) { d.hit = true; if (hit(e, w, dmg(e, "crabGrapple", G.body.share), "crabGrapple")) { burst(e, p.x, p.y, .6, 0, .3); w.shake?.(.1, .15); } }
      if (m <= .5 || !moved) { q.reached = true; q.live = false; q.on = false; burst(e, q.x, q.y, .5, 2, .3); d.i++; d.hit = false; if (d.i >= d.n) { finishGrapple(e, s, F); return; } } }
    // a live cable hurts whoever touches it (from the crab to its pincer)
    if (d.stage === "charge" || d.stage === "pull") for (const q of F.anchors) { if (!q.on || !q.live) continue;
      if (p.hp > 0 && segDist(p.x, p.y, e.x, e.y, q.x, q.y) <= G.cable.r + .2 && F.clock - q.cableAt >= G.cable.tick) { q.cableAt = F.clock; if (hit(e, w, dmg(e, "crabGrapple", G.cable.share), "crabCable")) { w.shockHit?.(); burst(e, p.x, p.y, .4, 2, .25); } } }
    if (s.t <= 0) finishGrapple(e, s, F);
  },
  crabSpout(e, s, w) {
    const S = CRAB.spout, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; d.left = S.jet; pose(e, "spout", .3, 0); K.toPhase(s, "active", A_("crabSpout").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0, 0); return; }
    if (d.left > 0) { d.left -= w.dt; const r = radiusOf(e);
      if (!d.hit && p.hp > 0 && laneDist(p.x, p.y, e.x + d.aim.x * r * .5, e.y + d.aim.y * r * .5, d.aim.x, d.aim.y, d.len) <= S.width) { d.hit = true; if (hit(e, w, dmg(e, "crabSpout"), "crabSpout")) { burst(e, p.x, p.y, .6, 1, .35); w.throwPlayer?.(e, d.aim, S.push); } }
      if (d.left <= 0) { const C = crabPools(e).column; C.on = true; C.x = e.x + d.aim.x * d.len; C.y = e.y + d.aim.y * d.len; C.r = S.column.r; C.t = 0; C.life = S.column.life; C.hit = d.hit; C.dmg = dmg(e, "crabSpout", S.column.share); burst(e, C.x, C.y, C.r, 1, .5); } }
    if (s.t <= 0) { pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabSpout").recover); }
  },
  crabScuttle(e, s, w) {
    const Sc = CRAB.scuttle, d = s.data, F = crabPools(e);
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; d.left = Sc.time; F.dashing = true; pose(e, "scuttle", .2, 0); K.toPhase(s, "active", A_("crabScuttle").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0, 0); return; }
    if (d.left > 0) { d.left -= w.dt; const ok = lurch(e, w, d.aim.x, d.aim.y, d.len / Sc.time * w.dt); d.stab -= w.dt;
      if (d.stab <= 0) { d.stab = Sc.stabEvery; const q = take(F.stabs) || F.stabs[(F.feetHits + Math.floor(F.clock * 20)) % F.stabs.length], side = (Math.floor(F.clock * 20) & 1) ? 1 : -1; crabFootAt(e, side, Math.floor(F.clock * 20) % CRAB.body.feet, FOOT); q.on = true; q.x = FOOT.x; q.y = FOOT.y; q.t = 0; q.life = .9; }
      if (!ok) d.left = 0; if (d.left <= 0) F.dashing = false; }
    if (s.t <= 0) { F.dashing = false; pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabScuttle").recover); }
  },
  crabGrabOne(e, s, w) {
    const G = CRAB.grabOne, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "grabReach", .5, 1); d.lunge = 0; K.toPhase(s, "active", A_("crabGrabOne").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0, 0); return; }
    if (!d.caught) { // the claw shoots out along its lane
      d.lunge += w.dt; const u = Math.min(1, d.lunge / G.lunge), tx = d.from.x + d.aim.x * G.reach * u, ty = d.from.y + d.aim.y * G.reach * u;
      if (p.hp > 0 && segDist(p.x, p.y, d.from.x, d.from.y, tx, ty) <= G.width && w.spinoHold?.(e, grabOneHold() + G.flight + G.guard)) { d.caught = true; d.t = 0; d.stage = "lift"; grabStart(e, grabOneHold()); e.crabHolding = true; pose(e, "grabHold", 1, .2); w.say?.(CRAB.text.grabOne); w.shake?.(.1, .15); return; }
      if (d.lunge > G.lunge + .1) { pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabGrabOne").recover + G.whiff); }
      return; }
    if (d.done) { if (s.phase === "active") K.toPhase(s, "recover", A_("crabGrabOne").recover); return; }
    if (!(p.hp > 0)) { letGo(e, s, w); K.toPhase(s, "recover", A_("crabGrabOne").recover); return; }
    d.t += w.dt; clawShoulder(e, d.side, SH); const h = crabHeading(e);
    if (d.stage === "toss") { // in the air: carried along her arc; down, hurt and knocked flat
      const u = Math.min(1, d.t / G.flight); w.carry?.(d.from.x + (d.to.x - d.from.x) * u, d.from.y + (d.to.y - d.from.y) * u); e.crabTossZ = Math.sin(Math.PI * u) * 1.2;
      if (u >= 1) { w.carry?.(d.to.x, d.to.y); letGo(e, s, w); hit(e, w, dmg(e, "crabGrabOne", G.land), "crabGrabOne", { piercing: true, grab: true }); burst(e, d.to.x, d.to.y, .8, 4, .45); w.stun?.(G.knock); w.shake?.(.12, .2); pose(e, "recover", .2, 0); K.toPhase(s, "recover", A_("crabGrabOne").recover); }
      return; }
    // held up in the claw, cut at
    w.carry?.(SH.x + h.x * (G.reach * .55), SH.y + h.y * (G.reach * .55)); const left = crabGrabTick(e, w.dt, G);
    if (d.t >= G.lift) { d.stage = "cut"; if (d.n < G.cuts && d.t >= G.lift + d.n * G.every) { d.n++; hit(e, w, dmg(e, "crabGrabOne", G.share), "crabGrabOne", { piercing: true, grab: true }); burst(e, p.x, p.y, .5, 0, .25); e.crabOpen = d.n % 2 ? .35 : 0; } }
    if (!(left > 0) || s.t <= 0) {
      if (d.n < G.cuts) { letGo(e, s, w, .8); w.say?.(CRAB.text.slipped); pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabGrabOne").recover); return; } // mashed free: no toss
      tossTo(e, w, d); d.stage = "toss"; d.t = 0; pose(e, "grabToss", .9, 1); w.say?.(CRAB.text.toss); }
  },
  crabGrabTwo(e, s, w) {
    const G = CRAB.grabTwo, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null;
        if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= G.r + .1 && w.spinoHold?.(e, grabTwoHold() + G.guard)) { d.caught = true; d.t = 0; d.stage = "lift"; grabStart(e, grabTwoHold()); e.crabHolding = true; pose(e, "grab2Hold", 1, .2); w.say?.(CRAB.text.grabTwo); w.shake?.(.1, .15); K.toPhase(s, "active", A_("crabGrabTwo").active); }
        else { pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabGrabTwo").recover + G.whiff); } } return; }
    if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0, 0); return; }
    if (d.done) { K.toPhase(s, "recover", A_("crabGrabTwo").recover); return; }
    if (!(p.hp > 0)) { letGo(e, s, w); K.toPhase(s, "recover", A_("crabGrabTwo").recover); return; }
    d.t += w.dt; const h = crabHeading(e), r = radiusOf(e), cutEnd = G.lift + G.cuts * G.every;
    w.carry?.(e.x + h.x * (r + G.reach * .7), e.y + h.y * (r + G.reach * .7)); const left = crabGrabTick(e, w.dt, G);
    if (d.t >= G.lift && d.t < cutEnd) { d.stage = "cut"; if (d.n < G.cuts && d.t >= G.lift + d.n * G.every) { d.n++; hit(e, w, dmg(e, "crabGrabTwo", G.share), "crabGrabTwo", { piercing: true, grab: true }); burst(e, p.x, p.y, .5, 0, .25); e.crabOpen = d.n % 2 ? .35 : 0; } }
    if (d.t >= cutEnd) { d.stage = "slam"; const k = (d.t - cutEnd) / G.slamEvery; e.crabSlam = Math.max(0, Math.min(1, k - Math.floor(k))); e.crabPose = "grab2Slam";
      if (d.slams < G.slams && d.t >= cutEnd + (d.slams + .5) * G.slamEvery) { d.slams++; hit(e, w, dmg(e, "crabGrabTwo", G.slamShare), "crabGrabTwo", { piercing: true, grab: true }); burst(e, p.x, p.y, .9, 4, .4); w.shake?.(.14, .2); w.say?.(CRAB.text.slam); } }
    if (!(left > 0) || s.t <= 0) {
      if (d.slams < G.slams && d.n <= G.cuts && d.t < cutEnd + G.slams * G.slamEvery - .02) { letGo(e, s, w, .8); w.say?.(CRAB.text.slipped); pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabGrabTwo").recover); return; } // mashed free: no more slams
      letGo(e, s, w); hit(e, w, dmg(e, "crabGrabTwo", G.drop), "crabGrabTwo", { piercing: true, grab: true }); w.stun?.(G.knock); pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabGrabTwo").recover); }
  },
  crabRail(e, s, w) {
    const R = CRAB.rail, d = s.data, F = crabPools(e), r = F.rail, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { if (d.none || !r.on) { finishRail(e, s, F); return; } r.stage = "shoot"; r.k = 0; s.tele = null; pose(e, "railShoot", .6, .4); K.toPhase(s, "active", A_("crabRail").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0, 0); return; }
    if (!r.on) { finishRail(e, s, F); return; }
    r.k += w.dt;
    if (r.stage === "shoot") { const u = Math.min(1, r.k / R.flight); r.hax = r.sx + (r.ax - r.sx) * u; r.hay = r.sy + (r.ay - r.sy) * u; if (r.two) { r.hbx = r.sx + (r.bx - r.sx) * u; r.hby = r.sy + (r.by - r.sy) * u; }
      if (u >= 1) { r.live = true; r.stage = "charge"; r.k = 0; burst(e, r.ax, r.ay, .55, 4, .35); if (r.two) burst(e, r.bx, r.by, .55, 4, .35); pose(e, "rail", .3, .2); } }
    else if (r.stage === "charge") { if (r.k >= R.charge) { r.stage = "ride"; r.k = 0; r.bodyHit = false; } }
    else if (r.stage === "ride") { // fast along the rail toward its goal (round the corner at the start point)
      const step = R.speed * w.dt, nu = r.u + Math.sign(r.goal - r.u) * Math.min(step, Math.abs(r.goal - r.u)); railAt(r, nu, RP);
      const dx = RP.x - e.x, dy = RP.y - e.y, m = hyp(dx, dy);
      if (m > 1e-6) { face(e, dx, dy); if (!lurch(e, w, dx / m, dy / m, m)) { r.goal = r.u; } else r.u = nu; }
      else r.u = nu;
      if (!r.bodyHit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= radiusOf(e) + R.body.r) { r.bodyHit = true; if (hit(e, w, dmg(e, "crabRail", R.body.share), "crabRail")) { burst(e, p.x, p.y, .6, 0, .3); w.shake?.(.1, .15); } }
      if (r.u === r.goal) { r.stage = "fuse"; r.k = 0; } }
    else if (r.stage === "fuse") { if (r.k >= R.end.fuse) railBurst(e, w, F, r); }
    else if (r.stage === "reel") { const u = Math.max(0, 1 - r.k / R.reel); r.hax = e.x + (r.ax - e.x) * u; r.hay = e.y + (r.ay - e.y) * u; if (r.two) { r.hbx = e.x + (r.bx - e.x) * u; r.hby = e.y + (r.by - e.y) * u; } if (r.k >= R.reel) { finishRail(e, s, F); return; } }
    // the live rail hurts whoever touches it: pincer A to the start point, and on to pincer B
    if (r.live && p.hp > 0 && F.clock - r.cableAt >= R.cable.tick && (segDist(p.x, p.y, r.ax, r.ay, r.sx, r.sy) <= R.cable.r + .2 || r.two && segDist(p.x, p.y, r.sx, r.sy, r.bx, r.by) <= R.cable.r + .2)) {
      r.cableAt = F.clock; if (hit(e, w, dmg(e, "crabRail", R.cable.share), "crabCable")) { w.shockHit?.(); burst(e, p.x, p.y, .4, 2, .25); } }
    if (s.t <= 0 && s.phase === "active") finishRail(e, s, F);
  },
  crabSlam(e, s, w) {
    const Sl = CRAB.slam, d = s.data, F = crabPools(e), p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null;
        for (const q of F.slams) { if (!q.on || q.down || q.seq !== s.seq) continue; q.down = true; q.t = 0; q.front = 0; burst(e, q.x, q.y, q.r, 4, .45); burst(e, q.x, q.y, q.r * .8, 0, .3);
          if (F.slamHit !== s.seq && p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= q.r + .15) { F.slamHit = s.seq; hit(e, w, dmg(e, "crabSlam", Sl.share), "crabSlam"); } }
        w.shake?.(d.both ? .16 : .12, .2); pose(e, "slam", 0, .1); e.crabSlam = 1; K.toPhase(s, "active", A_("crabSlam").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) { pose(e, null, 0, 0); e.crabSlam = 0; e.crabSlamBoth = false; } return; }
    e.crabSlam = Math.max(0, s.t / A_("crabSlam").active);
    if (s.t <= 0) { e.crabSlam = 0; pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabSlam").recover); }
  },
  mushroomButt(e, s, w) {
    const p = w.player;
    if (s.phase === "windup" && s.t <= 0) { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy), a = s.data.aim, R = radiusOf(e) + 1.05 + .3;
      if (m <= R && (m < .25 || (dx * a.x + dy * a.y) / m >= Math.cos(45 * Math.PI / 180)) && (!w.los || w.los(e, p))) hit(e, w, dmg(e, "mushroomButt"), "mushroomButt");
      s.tele = null; K.toPhase(s, "recover", A_("mushroomButt").recover); }
  },
};
// The Pincer Rail's pieces: an arm's length along (ux, uy) (the last dry land on its line, never past a wall), the passes and bolt
// angles (hashed per move), a point on the rail, an end's burst, and its end.
function railArm(e, w, ux, uy) { const R = CRAB.rail; let L = K ? K.rayLength(w, e, { x: ux, y: uy }, R.reach) : R.reach, last = 0; for (let l = R.step; l <= L + 1e-9; l += R.step) { if (!land(w, e.x + ux * l, e.y + uy * l)) break; last = l; } return last; }
export function railPasses(e, seq) { const [a, b] = CRAB.rail.passes; return a + hashSeed(`${e?.id}:crab-rail-passes:${seq}`) % (b - a + 1); }
export function railBoltAngle(e, seq, n) { return frac(`${e?.id}:crab-rail-bolt:${seq}:${n}`) * TAU; }
export function railAt(r, u, out) { if (u <= r.la) { const k = r.la > 0 ? u / r.la : 1; out.x = r.ax + (r.sx - r.ax) * k; out.y = r.ay + (r.sy - r.ay) * k; } else { const k = r.lb > 0 ? Math.min(1, (u - r.la) / r.lb) : 1; out.x = r.sx + (r.bx - r.sx) * k; out.y = r.sy + (r.by - r.sy) * k; } return out; }
const RP = { x: 0, y: 0 };
function railBurst(e, w, F, r) {
  const En = CRAB.rail.end, p = w.player, x = e.x, y = e.y; let caught = p.hp > 0 && hyp(p.x - x, p.y - y) <= En.r + .15;
  for (let i = 0; i < En.bolts; i++) { const a = r.boltA + i / En.bolts * TAU, ux = Math.cos(a), uy = Math.sin(a);
    if (!caught && p.hp > 0 && laneDist(p.x, p.y, x, y, ux, uy, En.boltLen) <= En.boltWidth + .15) caught = true;
    const b = take(F.bolts); if (b) { b.on = true; b.x = x; b.y = y; b.a = a; b.len = En.boltLen; b.t = 0; b.life = En.boltLife; } }
  if (caught && hit(e, w, dmg(e, "crabRail", En.share), "crabRail")) { w.shockHit?.(); burst(e, p.x, p.y, .5, 2, .3); }
  burst(e, x, y, En.r, 2, .45); burst(e, x, y, En.r, 0, .35); w.shake?.(.14, .22);
  r.ends++; const seq = Number(e.pack?.seq) || 0;
  if (r.ends >= r.plan) { r.live = false; r.stage = "reel"; r.k = 0; return; }
  r.goal = r.goal === 0 ? r.la + r.lb : 0; r.boltA = railBoltAngle(e, seq, r.ends); r.bodyHit = false; r.stage = "ride"; r.k = 0;
}
function finishRail(e, s, F) { const r = F.rail; r.on = false; r.live = false; r.stage = ""; s.tele = null; pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabRail").recover); }
function finishGrapple(e, s, F) { for (const q of F.anchors) { q.on = false; q.live = false; } s.tele = null; pose(e, "recover", 0, 0); K.toPhase(s, "recover", A_("crabGrapple").recover); }
// Where a toss lands: away from the crab, `toss` tiles (or shorter), turned a little either way until it is dry, open land.
function tossTo(e, w, d) {
  const G = CRAB.grabOne, p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1, a0 = Math.atan2(dy / m, dx / m);
  d.from = { x: p.x, y: p.y }; d.to = { x: p.x, y: p.y };
  for (const dist of [G.toss, G.toss * .65, G.toss * .35]) for (const da of [0, .45, -.45, .9, -.9]) { const x = p.x + Math.cos(a0 + da) * dist, y = p.y + Math.sin(a0 + da) * dist; if (land(w, x, y)) { d.to.x = x; d.to.y = y; return d.to; } }
  return d.to;
}

// ---------------------------------------------------------------- readiness
export function crabCan(e, s, w, id) {
  if (!CRAB_ATTACKS[id]) return true; if (CRAB_ATTACKS[id].scheduled) return false;
  if (id === "crabGrabOne" || id === "crabGrabTwo") return !(w.player?.hp <= 0) && !(w.held?.(e)) && !(Number(w.player?.heldUntil) > (Number(w.now) || 0) && w.player?.heldBy != null);
  if (id === "crabGrapple" || id === "crabRail") return crabLive(e, "anchors") === 0 && !e.crabFx?.rail?.on;
  return true;
}
// ---------------------------------------------------------------- every fighting frame, before the shared brain: it turns toward her.
export function crabTick(e, s, w, p) {
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  turnToward(e, p.x, p.y, CRAB.turn, w.dt); return false;
}
// The move a broken-off attack leaves (monster-pack.ts endAttack): its pose, its dash and its cables end with it.
export function crabEndAttack(e, s) { e.crabPose = null; e.crabClaw = 0; e.crabOpen = 0; e.crabSlam = 0; e.crabSlamBoth = false; e.crabTossZ = 0; if (s) s.windupTotal = 0; const F = e.crabFx; if (F) { F.dashing = false; for (const q of F.anchors) { q.on = false; q.live = false; } F.rail.on = false; F.rail.live = false; F.rail.stage = ""; for (const q of F.slams) if (!q.down) q.on = false; } }

// ---------------------------------------------------------------- its power: a Margin Warden's (game.ts hands the reference)
// `rev`: a Gate Revenant tuned for this Wayfarer (game.ts tuneGatePredator), as the Margin Wardens are made from; `wardenShare`: theirs
// (marginalia.ts RULES.warden.revenantShare). No hunt: no tries,
// retreat or bounty (it never leaves); felled, it is noted (save.landCrab.slain) and never laid again, so it pays once.
export function tuneLandCrab(c, rev, wardenShare = .5) {
  const P = CRAB_PROFILE, k = Number(wardenShare) > 0 ? Number(wardenShare) : .5, hp = Math.max(1, Math.round((Number(rev?.maxHp) || 1) * k * P.hpShare)), damage = Math.max(1, Math.round((Number(rev?.damage) || 1) * k * P.damageShare));
  Object.assign(c, { landCrab: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1, speedMultiplier: (Number(c.speedMultiplier) || 1) * P.speed, packName: P.name, aggro: false });
  return c;
}

// ---------------------------------------------------------------- the spawner (lightweight, pinned per section)
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
// The crabs a section first seen at version `V` holds (0, 1 or 2 spawns), deterministic per seed and section.
export function landCrabSpawns(map, seed, rx, ry, V = 0) {
  const C = LAND_CRABS; if (V !== 1 || !map || Math.abs(rx) + Math.abs(ry) < C.minDepth) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.canopy || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  const key = `${seed}:land-crab:v1:${rx}:${ry}`, h = hashSeed(key); if (h % 1000 >= C.perThousand) return [];
  const want = (hashSeed(`${key}:second`) % 1000) < C.secondPerThousand ? 2 : 1, width = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])];
  const dry = (x, y) => { const t = tiles[y * width + x]; return !!t && !t.blocked && !t.structure && !t.buildingId && !t.canopy && !t.environment && !crabWaterTile(t); };
  // the dry ground's stretches (4-connected), sized once: a spot must lie in one at least C.room tiles big
  const region = new Int16Array(width * width).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < width * width; i++) { if (region[i] >= 0 || !dry(i % width, (i / width) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % width, y = (j / width) | 0; n++;
      for (const [dx, dy] of NEIGH) { const nx = x + dx, ny = y + dy, k = ny * width + nx; if (nx < 0 || ny < 0 || nx >= width || ny >= width || region[k] >= 0 || !dry(nx, ny)) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const spots = [];
  for (const t of tiles) { if (!t || !(sizes[region[t.y * width + t.x]] >= C.room)) continue; if (!t || t.x < C.fromEdge || t.y < C.fromEdge || t.x > width - 1 - C.fromEdge || t.y > width - 1 - C.fromEdge) continue;
    let ok = true; for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) { const q = tiles[(t.y + dy) * width + t.x + dx]; ok = dry(t.x + dx, t.y + dy) && (Number(q.elev) || 0) === (Number(t.elev) || 0); }
    if (ok && busy.every((o) => hyp(o.x - t.x, o.y - t.y) >= C.clearOf)) spots.push(t); }
  spots.sort((a, b) => hashSeed(`${key}:${a.x}:${a.y}`) - hashSeed(`${key}:${b.x}:${b.y}`) || a.y - b.y || a.x - b.x);
  const out = [];
  for (const t of spots) { if (out.some((o) => hyp(o.x - t.x, o.y - t.y) < C.apart)) continue; out.push({ id: `${key}:${out.length}`, kind: CRAB_KIND, x: t.x, y: t.y, landCrab: true, boss: false }); if (out.length >= want) break; }
  return out;
}

// ---------------------------------------------------------------- the save record
// save.landCrab (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [spawn ids] } — the
// crabs that have fallen, so none is laid again however its ground is reloaded (each pays once). At most `keep`, the newest last.
export const CRAB_SAVE = Object.freeze({ keep: 400 });
export function ensureLandCrabState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.landCrab && typeof save.landCrab === "object" && !Array.isArray(save.landCrab) ? save.landCrab : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-CRAB_SAVE.keep) : [];
  save.landCrab = { ...raw, v: 1, slain };
  return save.landCrab;
}
export function noteCrabSlain(save, id) { const S = ensureLandCrabState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > CRAB_SAVE.keep) S.slain.splice(0, S.slain.length - CRAB_SAVE.keep); return true; }
export const crabSlainBefore = (save, id) => Array.isArray(save?.landCrab?.slain) && save.landCrab.slain.includes(id);
export { frac as crabFrac };
