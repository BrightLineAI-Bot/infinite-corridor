// The Foundry Bailiffs (Tim, 2026-12-12): three robot bruisers that always come together. Bulky blue and chrome plate, glowing
// accents, each with its own head, gun and melee weapon:
//   Rasterjack  (bruiserScreen) a boxy screen for a head that shows bands of colour; a long rifle; a broad sword.
//   Rictus      (bruiserSkull)  a chrome skull-like faceplate with red eye lights and orange trim; a hand cannon; a great axe.
//   Spindle     (bruiserCone)   a smooth tapered cone of a head, seamed, with a sensor band, a slowly turning ring of slit lights
//                               and a glowing tip: no face at all; a pistol; a hydraulic claw.
// They shoot a lot, throw grenades, set down one sentry turret between them, run in to seize the Wayfarer, lift her and shock her
// (mash-out only, no prompt), and swat her between them (the Swat Relay: no mash-out, so its opening charge is telegraphed and
// dodgeable). Together they are about the Stalker's power; one alone is not a world boss. Killing all three teaches one Echo,
// Closed Circuit (bruiser-echo.ts). Original designs and names.
//
// This module is data, the save record, the spawner and the power: pure, it imports random.ts and croc-burrow.ts (ground classes) only. The moves and runtime are
// bruiser-moves.ts, the squad brain and the relay bruiser-squad.ts, the game hooks bruiser-hooks.ts, the art bruiser-rig.ts,
// bruiser-render.ts and close-view-beast-bruiser.ts.
import { hashSeed } from "./random.ts";
import { crocGround } from "./croc-burrow.ts"; // the world's ground classes (water, lava, the void: none)

export const SCREEN_KIND = "bruiserScreen", SKULL_KIND = "bruiserSkull", CONE_KIND = "bruiserCone", TURRET_KIND = "bruiserTurret";
export const BRUISER_KINDS = Object.freeze([SCREEN_KIND, SKULL_KIND, CONE_KIND]);
export const isBruiser = (e) => e?.kind === SCREEN_KIND || e?.kind === SKULL_KIND || e?.kind === CONE_KIND;
export const isBruiserTurret = (e) => e?.kind === TURRET_KIND;
export const isBruiserKin = (e) => isBruiser(e) || isBruiserTurret(e);
export const TRIO_NAME = "The Foundry Bailiffs";

// ---------------------------------------------------------------- the power (Tim: "all three together about the Stalker")
// Each robot's health is `hpShare` of the Stalker's (stalker.ts STALKER.vitals: half a full build's Gate Revenant × beast endurance):
// a third, so the three together hold the Stalker's health (Tim, 2026-12-19: "make them the health of the stalker"; 1.3 each, 3.9
// together, before), and its blow `damageShare` of the Stalker's; regional scaling is the Stalker's (game.ts regionalScale: Wayfarer-tuned below ring
// 100, the beasts' ramp to ring 150, Beast Torment on its blows). The turret's health and blow are shares of one robot's (its health
// share rose from .16 to .624 with the 2026-12-19 cut, so the Sentry keeps the health it had: .208 of the Stalker's).
// Measured (tests/foundry-bailiffs.test.ts, the headless duel): the trio, its turret and grenades included, fall in about a third of
// the Stalker's time at the Stalker's health (it dodges; they do not), dealing about as much a second (see the power table in that test).
export const BRUISER_POWER = Object.freeze({
  hpShare: 1 / 3, damageShare: 1, staggerResistance: .85, attackGap: .5,
  turret: Object.freeze({ hpShare: .624, damageShare: .55 }),
});
// Who is who: name, epithet, gun, melee moves, brain speed and look (the art reads `look`).
export const BRUISERS = Object.freeze({
  [SCREEN_KIND]: Object.freeze({ name: "Rasterjack", epithet: "The Test Signal", look: "screen", weapon: "sword", gun: "rifle", index: 0, speed: 1.05,
    melee: Object.freeze(["bruSlash", "bruLunge", "bruCleave"]) }),
  [SKULL_KIND]: Object.freeze({ name: "Rictus", epithet: "The Grinning Plate", look: "skull", weapon: "axe", gun: "cannon", index: 1, speed: .95,
    melee: Object.freeze(["bruHew", "bruSpin", "bruQuake"]) }),
  [CONE_KIND]: Object.freeze({ name: "Spindle", epithet: "The Sensor Spire", look: "cone", weapon: "claw", gun: "pistol", index: 2, speed: 1.1,
    melee: Object.freeze(["bruRake", "bruPierce", "bruLodestone"]) }),
});
export const TRIO_ORDER = Object.freeze([SCREEN_KIND, SKULL_KIND, CONE_KIND]);

// ---------------------------------------------------------------- the numbers (every move's own; the attacks' rows below)
export const BRUISER = Object.freeze({
  version: 1,
  turn: 3.2, // radians a second each turns toward its aim between moves
  radius: .46, // body radius (tiles) for its own checks (the game's bodyRadius decides collisions)
  // Guns (bruFire): `rounds` a volley, `gap` s between rounds, `spread` radians between the rounds of one shot (pistol: a fan fired at
  // once), `speed` tiles a second, `r` a round's radius, `life` s, `share` of bruFire's damage a round. A thin lane is marked from
  // the muzzle along each round's line through the wind-up.
  guns: Object.freeze({
    rifle: Object.freeze({ rounds: 4, gap: .13, spread: 0, fan: false, speed: 11, r: .16, life: .85, share: 1 }),
    cannon: Object.freeze({ rounds: 2, gap: .32, spread: 0, fan: false, speed: 8, r: .26, life: 1.05, share: 1.45 }),
    pistol: Object.freeze({ rounds: 3, gap: 0, spread: .3, fan: true, speed: 9.5, r: .16, life: .85, share: 1 }),
  }),
  shotLane: .22, // the half width of a round's marked lane
  // Grenades (bruGrenade): thrown in an arc over `flight` s, `arc` tiles high at the top, landing where the squad chose (bruiser-squad.ts
  // grenadeSpot); the landing ring is marked from the throw; after landing a fuse of `fuse` s (its ring tightening), then it bursts `r`
  // round. Never thrown where an ally stands or will be within `allyClear` tiles. At most `perRobot` in the air or on the ground each.
  grenade: Object.freeze({ flight: .75, arc: 1.5, fuse: .85, r: 1.35, allyClear: 1.75, perRobot: 2, maxRange: 8, lead: 1.6 }),
  // The grab (bruGrab): a lane `reach` long and `width` either side is marked through the wind-up; it runs in over `run` s; caught, it
  // lifts her `lift` s, shocks her `ticks` times `every` s apart (`share` each), then throws her down (`end` share, knocked down
  // `knock` s). Each attack or dodge press takes `mash` s off the hold (never below `floor`); `guard` s backstop; `whiff` s more
  // recovery when it misses. Only one of the trio holds her at a time; after any hold ends none grabs for `gap` s.
  // Held, she is carried `carry` tiles before its middle and drawn `held` tiles up (in its raised hands).
  grab: Object.freeze({ reach: 4.6, width: .6, run: .5, lift: .35, ticks: 4, every: .45, share: .22, end: .35, knock: .8, mash: .22, floor: .35, guard: .8, whiff: .5, gap: 6, carry: .42, held: 1.3 }),
  // Arc Link (bruLink): the robots alive stand still and a current is marked between each pair (`width` either side) for the wind-up;
  // then it runs once. Needs `min` robots alive and within `span` tiles of one another.
  link: Object.freeze({ width: .42, min: 2, span: 9 }),
  // The turret (bruTurret): set down `ahead` tiles toward her over the wind-up (a kneel); `life` s, then it powers down; it fires
  // bursts (bruTurretBurst) at her. ONE for the whole trio at a time. Its rounds: `rounds` a burst `gap` s apart along a lane marked
  // through its `warn`; `range` tiles at most.
  turret: Object.freeze({ ahead: 1.1, life: 22, range: 8.5, rounds: 3, gap: .16, speed: 9, r: .16, roundLife: 1, scale: 1.3, radius: .4 }),
  // Melee: the sword
  slash: Object.freeze({ radius: 1.9, arc: 140, push: .6 }),
  lunge: Object.freeze({ dist: 3.2, width: .55, time: .28, hitR: .55 }),
  cleave: Object.freeze({ range: 5.2, flight: .45, leap: 1.3, r: 1.25 }),
  // the axe
  hew: Object.freeze({ reach: 1.25, r: .95 }),
  spin: Object.freeze({ r: 2.05, turns: 2 }),
  quake: Object.freeze({ steps: 3, every: 1.05, first: 1.2, r: .8, lag: .2 }),
  // the claw
  rake: Object.freeze({ radius: 1.6, arc: 120, second: .3 }),
  pierce: Object.freeze({ dist: 3.4, width: .45, time: .2, hitR: .45 }),
  lodestone: Object.freeze({ cone: 55, range: 5, pull: 2.3, hold: .8, snap: 1.05, snapReach: 1.2 }),
  // The Swat Relay (Tim, 2026-12-12: "one robot charges and swats the Wayfarer airborne toward a second robot..."). No mash-out: once
  // swatted she takes the combo, so the opening is the fight's clearest tell: `windup` s crouched (weapon drawn right back), the
  // charge lane marked from the start, and the catchers walking (never teleporting) to their marked catch spots. The charge runs
  // `charge` s along its lane (`width` either side). Struck, she flies `flight` s (`arc` tiles high) to land `catchGap` tiles before
  // the next robot, who swats her on (or slams her, the last), if it stood within `catchTol` of its marked spot and `catchRange` of
  // her; else the chain ends there (one robot: a swat knockback of `knock` tiles). A catcher walks at `walk` × `catchSpeed` × its pace and is
  // given the catch only if it can reach its spot (`reachK` of the time to spare) before she does; the spots turn to the side nearer them. Every link is a short pause (`beat` s) before the
  // next blow. Damage (Tim's target: a full-health Wayfarer at par gear survives the full combo with about 20–35% left, `target`):
  // each blow takes `swat` (the opening and the second swat) or `slam` of a PAR build's toughness at her stat points (stages.ts
  // beastThreatReference: health ÷ (1 − guard), so after her guard a par Wayfarer loses exactly that share of her health; better
  // armour, less; worse, more); the full combo is swat + swat + slam = 72% of a par Wayfarer's health. Without the game's reference (a
  // headless world) each blow is `fallback` × its share of bruSwat's damage. Shared cooldown `cooldown` s across the trio (the first
  // not before `first` s of fighting); never chained into a grab (`grabAfter` s none after).
  relay: Object.freeze({ windup: 1.15, charge: .42, width: .62, flight: .5, arc: 1.4, catchGap: .85, catchTol: .9, catchRange: Object.freeze([1.2, 5.6]), catchAhead: 3.1, catchTurn: .55,
    catchSpeed: 1.75, walk: 2.1, reachK: 1, beat: .12, knock: 2.2, swat: .2, slam: .32, fallback: 3, cooldown: 28, first: 9, grabAfter: 5, target: Object.freeze([.2, .35]), stun: .7 }),
  // Separation: robots closer than `apart` tiles step apart at `push` × their pace.
  apart: 1.25, push: .9, kinStop: .8, // a dash stops short when a kinsman stands this close ahead (it never runs through its own)
  text: Object.freeze({
    arrive: "Three heavy figures in blue plate turn as one. The Foundry Bailiffs have found you.",
    grab: "It seizes you and hauls you off your feet!",
    shock: "Current tears through you!",
    slipped: "You twist out of its grip!",
    thrown: "It hurls you to the ground!",
    swat: "It swats you into the air!",
    slam: "It drives you into the ground!",
    turret: "It sets a sentry turret down.",
    turretDown: "The sentry turret powers down.",
    trioFallen: "The last of the Foundry Bailiffs falls.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × the robot's damage; `big` marks the heavy hits (a third of a strong build's health or more), the rest are chip.
// `who`: the robot kinds that know it (all three when absent). `scheduled`: only the squad starts it (bruCatch).
export const BRUISER_ATTACKS = Object.freeze({
  bruFire: { id: "bruFire", name: "Volley", range: [2, 8.5], cooldown: 3.2, windup: .55, active: .6, recover: .35, damage: .24, tags: ["ranged"], text: "It levels its gun; a thin line marks each round's path. Step off the line." },
  bruGrenade: { id: "bruGrenade", name: "Grenade", range: [2.5, 8.5], cooldown: 10, windup: .6, active: .2, recover: .45, damage: .85, tags: ["ranged", "ground"], text: "It lobs a grenade in an arc; its landing ring is marked before it lands and tightens on its fuse. Get out of the ring." },
  bruTurret: { id: "bruTurret", name: "Sentry Turret", range: [2.5, 9], cooldown: 22, windup: 1, active: .2, recover: .55, damage: 0, tags: ["summon"], text: "It kneels and sets down a small sentry that fires marked bursts. Only one stands at a time; break it." },
  bruGrab: { id: "bruGrab", name: "Seize", range: [1.4, 5.2], cooldown: 14, windup: .85, active: 3.4, recover: .7, damage: 1, tags: ["grab", "melee", "dash"], text: "It crouches and runs in along the marked lane to seize you, lift you and shock you. Roll out of the lane." },
  bruLink: { id: "bruLink", name: "Arc Link", range: [0, 9], cooldown: 17, windup: 1.1, active: .35, recover: .55, damage: 1, tags: ["ground"], text: "They plant their feet and a current is marked between them; then it runs. Stay off the lines." },
  bruSwat: { id: "bruSwat", name: "Swat Relay", range: [2.2, 6.4], cooldown: 30, windup: BRUISER.relay.windup, active: 4, recover: .8, damage: 1, tags: ["melee", "dash", "relay"], text: "One crouches with its weapon drawn back while the others walk to their marked spots; then it charges along the marked lane. Swatted, you are knocked from one to the next and slammed down: get out of the lane." },
  bruCatch: { id: "bruCatch", name: "Catch", range: [0, 99], cooldown: 0, windup: 9, active: 4, recover: .6, damage: 1, scheduled: true, tags: ["melee", "relay"], text: "It braces at its marked spot to swat you on." },
  // the sword (Rasterjack)
  bruSlash: { id: "bruSlash", name: "Broad Slash", range: [0, 2.1], cooldown: 3, windup: .55, active: .2, recover: .5, damage: .55, who: [SCREEN_KIND], tags: ["melee"], text: "Its sword sweeps the marked arc in front of it. Back off or roll through behind it." },
  bruLunge: { id: "bruLunge", name: "Signal Lunge", range: [1.2, 4], cooldown: 5.5, windup: .6, active: .45, recover: .55, damage: .75, who: [SCREEN_KIND], tags: ["melee", "dash"], text: "It thrusts along the marked lane, sword first. Step out of the lane." },
  bruCleave: { id: "bruCleave", name: "Falling Cleave", range: [2, 5.2], cooldown: 9, windup: .9, active: .7, recover: .7, damage: 1.25, big: true, who: [SCREEN_KIND], tags: ["melee", "leap"], text: "It leaps and brings its sword down on the marked circle. Get out of the circle." },
  // the axe (Rictus)
  bruHew: { id: "bruHew", name: "Hew", range: [0, 2.1], cooldown: 4.5, windup: .8, active: .2, recover: .6, damage: 1.15, big: true, who: [SKULL_KIND], tags: ["melee"], text: "It raises its axe high over the marked spot in front of it and hews down. Step aside." },
  bruSpin: { id: "bruSpin", name: "Reaping Spin", range: [0, 2.2], cooldown: 7, windup: .7, active: .8, recover: .6, damage: .6, who: [SKULL_KIND], tags: ["melee"], text: "It turns with its axe out; the ring round it is marked. Get out of the ring." },
  bruQuake: { id: "bruQuake", name: "Grave Quake", range: [1.5, 5], cooldown: 9, windup: .8, active: 1.1, recover: .6, damage: .7, who: [SKULL_KIND], tags: ["ground"], text: "It drives its axe into the ground; marked rings burst one after another along the ground toward you. Step out of their line." },
  // the claw (Spindle)
  bruRake: { id: "bruRake", name: "Rake", range: [0, 1.9], cooldown: 3.2, windup: .5, active: .5, recover: .5, damage: .42, who: [CONE_KIND], tags: ["melee"], text: "Its claw rakes the marked arc, then the other side. Back off." },
  bruPierce: { id: "bruPierce", name: "Piston Pierce", range: [1.2, 4], cooldown: 5.5, windup: .6, active: .35, recover: .55, damage: .8, who: [CONE_KIND], tags: ["melee", "dash"], text: "Its claw shoots out on its piston along the marked lane. Step out of the lane." },
  bruLodestone: { id: "bruLodestone", name: "Lodestone Claw", range: [1.5, 5], cooldown: 11, windup: .75, active: 1.1, recover: .6, damage: 1.1, big: true, who: [CONE_KIND], tags: ["melee", "pull"], text: "Its open claw hums: the marked cone pulls you toward it (a pull, never a grab); then it snaps shut on the marked spot before it. Walk out of the cone." },
  // the empowered Bailiffs' own (BRUISER_EMPOWERED: only those the Listener calls in know them; `empowered` keeps them off the others)
  bruRocket: { id: "bruRocket", name: "Rocket Burst", range: [1.5, 7.5], cooldown: 6.5, windup: .55, active: 3.3 /* its bursts' re-aims and its cut's tell at the floor (was 2.6) */, recover: .55, damage: .75, empowered: true, tags: ["melee", "dash"], text: "Its rocket pack flares red and its lane is marked: it bursts along it, again and again, each burst re-aimed and marked, leaving burning ground behind; then a cut as it lands, its arc marked. Step out of the lanes and off the fire." },
  bruOrb: { id: "bruOrb", name: "Charged Core", range: [0, 9], cooldown: 13, windup: 1, active: .25, recover: .4, damage: 1.2, empowered: true, big: true, tags: ["ranged"], text: "A ball of red current gathers over its head. It throws it at once along a marked lane, or carries it while it fights (touching it then burns), and throws it before long, always along a marked lane." },
  // the turret's own move
  bruTurretBurst: { id: "bruTurretBurst", name: "Sentry Burst", range: [0, 8.5], cooldown: 2.4, windup: .7, active: .5, recover: .3, damage: .55, tags: ["ranged"], text: "The sentry's line of fire is marked, then it fires a short burst along it. Step off the line." },
});
// Each robot's move list: the shared moves, then its melee.
const SHARED = ["bruFire", "bruGrenade", "bruTurret", "bruGrab", "bruLink", "bruSwat"];
export const BRUISER_MOVES = Object.freeze(Object.fromEntries(BRUISER_KINDS.map((k) => [k, Object.freeze([...SHARED, ...BRUISERS[k].melee])])));
export const BRUISER_GRABS = Object.freeze(["bruGrab"]);
export const TURRET_MOVES = Object.freeze(["bruTurretBurst"]);

// ---------------------------------------------------------------- the empowered Bailiffs (Tim, 2026-12-29)
// Only the severed Listener calls these in (far-array.ts LISTENER_FIGHT, game.ts listenerCall); the Bailiffs of the world are unchanged.
// "Empowered versions of the foundry bailiffs... larger... more health... Dodge burst... rocket packs... a trail of fire on the ground...
// when they come out of their Dodge... an attack... three sentries... each one of them can throw a sentry out... a large ball of energy...
// launch this energy ball at you immediately, or... travel around with it... on their backs... their whole body will become like a hit
// box... they can't hold it forever... black with red accents". Their brain, squad and every other move are the Bailiffs' own.
// - `scale`, `hp`, `damage`, `speed`: × the Bailiff it is (its health and blow first set from the Listener's reference: far-array.ts
//   bailiffSummonVitals). Blows stay about a Bailiff's (`damage` 1.1 at most: they already hit hard).
// - `rocket` (bruRocket): `dashes` bursts of `dist` tiles over `dash` s each, re-aimed with a marked lane for `aim` s between them; each
//   leaves a burning `trail` strip (`life` s, chip `damage` × the move's blow each `every` s she stands on it; at most `perRobot` a robot,
//   the oldest goes first); a cut on landing (`slash`: an arc marked for `telegraph` s, `share` × the move's blow).
// - `turret` (Tim: "each bailiff can throw out one sentry"): `perRobot` sentry each (the Bailiffs' own, BRUISER.turret), more often than
//   the trio's one (`gap` s after its last, against the trio's 22 s move cooldown), at most `cap` across every empowered Bailiff at once.
// - `ball` (bruOrb): charged over the move's wind-up; thrown at once (`launchNow` share of the time, when she is in `range`) or carried
//   over its head, where touching the robot burns (`contact`: × the move's blow, once each `every` s); thrown once it has held it
//   `minHold` s and she is in `range`, and always by `hold` s. Every throw is marked along its lane for `aim` s first.
//   Coordination (Tim: "very good intelligence... how to coordinate their balls... save them up for the wambo combo... while one's
//   attacking you or holding you, they'll launch their balls at you"), on the squad's own board (bruiser-squad.ts, one record a pair):
//   a carried ball is thrown when another of them is attacking her within `cover` tiles, or while she is held or swatted along the
//   relay (at most `relayBalls` into one relay); it is held back while the relay is due within `saveFor` s; and no two throws of the
//   pair start within `gap` s of each other unless she is held or stunned (longer than any difference in their flight, so two never
//   land in one instant). Its blow is `parCap` of a par build's toughness at most (the game's w.bruPar), so a ball and the whole
//   relay (72%) leave a par Wayfarer standing.
// - `palette`: black plate, red trim and glow (Standard View bruiser-render.ts, Close View close-view-beast-bruiser.ts).
export const BRUISER_EMPOWERED = Object.freeze({
  version: 1, scale: 1.2, hp: 1.3, damage: 1.12, speed: 1.05,
  moves: Object.freeze(["bruRocket", "bruOrb"]),
  rocket: Object.freeze({ dashes: 3, dash: .24, dist: 3.4, aim: .62 /* each burst's re-aim: the world-beast floor (beast-tells.ts; was .28) */, width: .6, hitR: .55 }),
  slash: Object.freeze({ telegraph: .62 /* its cut's tell: the world-beast floor (beast-tells.ts; was .32) */, radius: 2.1, arc: 160, share: 1.6 }),
  trail: Object.freeze({ perRobot: 6, life: 4, width: .45, damage: .22, every: .5 }),
  turret: Object.freeze({ perRobot: 1, cap: 2, gap: 9 }),
  ball: Object.freeze({ radius: .55, hold: 5.5, minHold: 1.4, range: Object.freeze([2.5, 8]), aim: .62 /* its throw's tell: the world-beast floor (beast-tells.ts; was .4) */, speed: 6.5, life: 2.4, launchNow: .45, lift: 1.55, contact: Object.freeze({ share: .3, every: .8, reach: .5 }),
    gap: 1.3, cover: 2.6, saveFor: 2.5, relayBalls: 1, parCap: .22 }),
  palette: Object.freeze({ plate: "#1d1d23", plateLight: "#34343e", plateDark: "#0f0f13", plateDeep: "#07070a", plateHi: "#2b2b34", blued: "#15151b", sheen: "#ffd4d0", rimLight: "#ff8f86",
    chrome: "#d6cccc", chromeDark: "#7a6868", seam: "#ff3b2f", glow: "rgba(255,59,47,", outline: "#050304", core: "#ff6a58", edge: "#ff9d90", trim: "#e3202a", trimDark: "#8c0c13",
    screen: "#140808", bezel: "#ff6a58", cone: "#23232b", coneLight: "#46464f", coneDark: "#101014", band: "#0a0506", slit: "#ff4a3a", tip: "#ffc4b4",
    turret: "#1d1d23", turretDark: "#0a0a0e", turretEye: "#ff2a1a", flame: "#ff3a1e", flameHot: "#ffd27a", ball: "#ff3b2f", ballHot: "#fff0e0" }),
});
// Make `c` (a Bailiff, kind one of the trio) an empowered one with base vitals `v` ({ hp, damage }).
export function empowerBruiser(c, v) {
  const E = BRUISER_EMPOWERED; tuneBruiser(c, { hp: 1, damage: 1 }); const R = BRUISERS[c.kind]; if (!R) return c;
  const hp = Math.max(1, Math.round((Number(v?.hp) || 1) * E.hp)), damage = Math.max(1, Math.round((Number(v?.damage) || 1) * E.damage)), speed = (Number(c.bruBaseSpeed) || 1) * E.speed;
  Object.assign(c, { bruEmpowered: E.version, hp, maxHp: hp, damage, baseDamage: damage, scale: (Number(c.scale) || 1.15) * E.scale, bodyRadius: (Number(c.bodyRadius) || .46) * E.scale, speedMultiplier: speed, bruBaseSpeed: speed,
    packAttacks: [...BRUISER_MOVES[c.kind], ...E.moves], packName: `${R.name}, Empowered`, aggro: true });
  return c;
}
export const isEmpowered = (e) => !!e?.bruEmpowered;

// ---------------------------------------------------------------- tuning (game.ts hands the Stalker's base vitals)
// `ref`: { hp, damage } the Stalker's own before its regional ramp (game.ts stalkerBaseVitals). Felled, each is noted
// (save.bruisers.slain) and never laid again; the Echo pays once, when the last of its trio falls.
export function tuneBruiser(c, ref) {
  const P = BRUISER_POWER, R = BRUISERS[c.kind]; if (!R) return c;
  const hp = Math.max(1, Math.round((Number(ref?.hp) || 1) * P.hpShare)), damage = Math.max(1, Math.round((Number(ref?.damage) || 1) * P.damageShare));
  const speed = (Number(c.speedMultiplier) || 1) * R.speed;
  Object.assign(c, { bruiser: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1,
    speedMultiplier: speed, bruBaseSpeed: speed, packName: R.name, aggro: false });
  return c;
}
// In a crossing (crossing-variety.ts CROSSING_VARIETY.kin, version 2; Tim, 2026-12-25: "they can just be dungeon creatures"): `v` the
// table's base { hp, damage }, which the crossing's own scaling then takes as it takes every creature there (game.ts
// createEnemyFromSpawn, regionalScale: `dungeonKin` makes them ordinary, never the Stalker's ramp). Their squad, moves, poise and pace
// are the trio's own; the base speed is left for the runtime to take once the crossing's pace is applied (bruiser-moves.ts).
export function tuneCrossingBruiser(c, v) {
  const P = BRUISER_POWER, R = BRUISERS[c.kind]; if (!R) return c;
  const hp = Math.max(1, Math.round(Number(v?.hp) || 1)), damage = Math.max(1, Math.round(Number(v?.damage) || 1));
  Object.assign(c, { bruiser: true, dungeonKin: true, boss: false, hp, maxHp: hp, damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap,
    speedMultiplier: (Number(c.speedMultiplier) || 1) * R.speed, packName: R.name, aggro: false });
  return c;
}
export function tuneTurret(c, owner) {
  const T = BRUISER_POWER.turret, hp = Math.max(1, Math.round((Number(owner?.maxHp) || 1) * T.hpShare)), damage = Math.max(1, Math.round((Number(owner?.damage) || 1) * T.damageShare));
  Object.assign(c, { bruiserTurret: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, speedMultiplier: 0, bruBaseSpeed: 0, staggerResistance: 1, attackGap: .2, packName: "Bailiff Sentry", noRewards: true,
    threatRing: owner?.threatRing, scale: BRUISER.turret.scale, baseScale: BRUISER.turret.scale, bodyRadius: BRUISER.turret.radius, aggro: true });
  return c;
}

// ---------------------------------------------------------------- the spawner (pinned per section)
// Where they turn up (Tim: "at the Stalker's tier"): a section first seen at `version` (its atlas entry pins `bruiserVersion`, written
// only once the Wayfarer has the Stalker's Aperture tier: game.ts), `minDepth` rings out, at `perThousand` ‰ (`machinePerThousand` on
// or near machine ground: the Machine Homeworld, the marrow, biomech ground; iron-croc.ts ironMachineGround). All three together on
// a stretch of open ground at least `room` tiles, `spread` tiles apart in a triangle; never in a town, far domain, building, keep,
// Pentagon, underwater or the sky, and never beside another lesser beast.
export const BRUISER_SPAWN = Object.freeze({ version: 1, key: "foundry-bailiffs", perThousand: 14, machinePerThousand: 95, minDepth: 12, fromEdge: 5, spread: 2.2, clearOf: 2.5, room: 120,
  lesser: Object.freeze(["landCrab", "mireCroc", "ironCroc"]) });
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const openTile = (t) => !!t && !t.structure && !t.buildingId && !t.canopy && !t.environment && !t.hazard && crocGround(t) !== "none"; // (crocGround: blocked, pits, water, lava and the void are "none")
// The trio a section first seen at version `V` holds ([] or three), deterministic per seed and section. `machine`: on or near machine
// ground (the caller's ironMachineGround).
export function bruiserSpawns(map, seed, rx, ry, V = 0, machine = false) {
  const T = BRUISER_SPAWN;
  if (V !== T.version || !map || Math.abs(rx) + Math.abs(ry) < T.minDepth) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.canopy || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  if ((map.enemySpawns || []).some((q) => T.lesser.includes(q.kind))) return [];
  const key = `${seed}:${T.key}:v${T.version}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= (machine ? T.machinePerThousand : T.perThousand)) return [];
  const width = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])], ok = (x, y) => x >= 0 && y >= 0 && x < width && y < width && openTile(tiles[y * width + x]);
  const region = new Int16Array(width * width).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < width * width; i++) { if (region[i] >= 0 || !ok(i % width, (i / width) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % width, y = (j / width) | 0; n++;
      for (const [dx, dy] of NEIGH) { const nx = x + dx, ny = y + dy, k = ny * width + nx; if (!ok(nx, ny) || region[k] >= 0) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  // a centre whose three corners (a triangle `spread` round it, its turn hashed) stand on the same level of the same open stretch
  const turn = (hashSeed(`${key}:turn`) % 628) / 100, corners = [0, 1, 2].map((i) => [Math.cos(turn + i * 2.0944) * T.spread, Math.sin(turn + i * 2.0944) * T.spread]);
  const fits = (t) => { if (!(sizes[region[t.y * width + t.x]] >= T.room)) return false; if (t.x < T.fromEdge || t.y < T.fromEdge || t.x > width - 1 - T.fromEdge || t.y > width - 1 - T.fromEdge) return false;
    for (const [cx, cy] of corners) { const x = Math.round(t.x + cx), y = Math.round(t.y + cy); if (!ok(x, y) || region[y * width + x] !== region[t.y * width + t.x] || (Number(tiles[y * width + x].elev) || 0) !== (Number(t.elev) || 0)) return false;
      if (!busy.every((o) => hyp(o.x - x, o.y - y) >= T.clearOf)) return false; }
    return true; };
  const spots = []; for (const t of tiles) if (t && ok(t.x, t.y) && fits(t)) spots.push(t);
  if (!spots.length) return [];
  spots.sort((a, b) => hashSeed(`${key}:${a.x}:${a.y}`) - hashSeed(`${key}:${b.x}:${b.y}`) || a.y - b.y || a.x - b.x);
  const c = spots[0];
  return TRIO_ORDER.map((kind, i) => ({ id: `${key}:${i}`, kind, x: Math.round(c.x + corners[i][0]), y: Math.round(c.y + corners[i][1]), bruiser: true, bruTrio: key, boss: false }));
}
// The trio's id from a member's spawn id (its last ":<n>" dropped).
export const trioOf = (id) => typeof id === "string" ? id.replace(/:\d+$/, "") : "";

// ---------------------------------------------------------------- the save record
// save.bruisers (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept):
//   { v: 1, slain: [robot spawn ids], paid: [trio ids] } — each robot felled is never laid again; a trio whose last robot fell is
//   `paid`: its Echo was given (once: save.echoes.owned keeps it), so a reload can never pay it again. At most `keep` / `keepPaid`.
export const BRUISER_SAVE = Object.freeze({ keep: 600, keepPaid: 200 });
const idList = (a, max) => Array.isArray(a) ? [...new Set(a.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-max) : [];
export function ensureBruiserState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.bruisers && typeof save.bruisers === "object" && !Array.isArray(save.bruisers) ? save.bruisers : {};
  save.bruisers = { ...raw, v: 1, slain: idList(raw.slain, BRUISER_SAVE.keep), paid: idList(raw.paid, BRUISER_SAVE.keepPaid) };
  return save.bruisers;
}
const push = (list, id, max) => { list.push(id); if (list.length > max) list.splice(0, list.length - max); };
export function noteBruiserSlain(save, id) { const S = ensureBruiserState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; push(S.slain, id, BRUISER_SAVE.keep); return true; }
export const bruiserSlainBefore = (save, id) => Array.isArray(save?.bruisers?.slain) && save.bruisers.slain.includes(id);
// Whether every robot of trio `trio` is slain (its three spawn ids).
export const trioFallen = (save, trio) => !!trio && [0, 1, 2].every((i) => bruiserSlainBefore(save, `${trio}:${i}`));
export function noteTrioPaid(save, trio) { const S = ensureBruiserState(save); if (!S || !trio || S.paid.includes(trio)) return false; push(S.paid, trio, BRUISER_SAVE.keepPaid); return true; }
export const trioPaid = (save, trio) => Array.isArray(save?.bruisers?.paid) && save.bruisers.paid.includes(trio);

// ---------------------------------------------------------------- their Echo: Closed Circuit (Tim: "an on-hit Echo, triggering on melee hits")
// The trio's one Echo, given when the last of a trio falls (bruiser-hooks.ts bruiserSlain; once: save.echoes.owned and save.bruisers.paid).
// Its rules (bruiser-echo.ts circuitHit; game.ts landHit calls it for melee hits only, never a shot, spell, proc or Echo's copy):
//   Each melee hit WIRES the foe it lands on: a live contact for `nodeMs` ms (a fresh hit renews it); at most `nodes` foes are wired
//   (the oldest contact drops). Each melee hit also builds one CHARGE; on the `charges`th the circuit CLOSES on that hit: a current runs
//   from you to the nearest wired foe within `reach` tiles, from it to the nearest wired foe within `reach` of that one, and on (a chain
//   through every wired foe in reach, at most `nodes` links). Every wired foe in the chain takes `share` of the closing hit and is jolted
//   (a `stun` s stagger; bosses, beasts and elites `bossStun`); any other foe standing within `width` tiles of a link (caught on the
//   wire between) takes `lineShare` × that. The charges and contacts then clear. The current is never a hit itself (nothing chains).
// Unlike the other on-hit Echoes (one foe's stacks bursting round it, a heal, a mark that raises damage taken, spikes every third
// swing): it is spatial: the lines between you and the foes you have struck are the weapon, so how you weave through a crowd matters.
export const CIRCUIT_ECHO_ID = "foundryBailiffs";
export const CLOSED_CIRCUIT = Object.freeze({ charges: 4, nodes: 4, nodeMs: 5000, reach: 6, share: .35, lineShare: .5, width: .45, stun: .25, bossStun: .08, gapMs: 60, life: .3, color: "#8fdcff" });
export const CLOSED_CIRCUIT_TEXT = `Your melee hits wire the foes they land on (up to ${CLOSED_CIRCUIT.nodes}, for ${CLOSED_CIRCUIT.nodeMs / 1000} s). Every ${CLOSED_CIRCUIT.charges}th melee hit closes the circuit: a current runs from you through each wired foe in turn (each within ${CLOSED_CIRCUIT.reach} tiles of the last), striking each for ${Math.round(CLOSED_CIRCUIT.share * 100)}% of that hit and jolting it, and any other foe on the wire between for half that.`;
export const CIRCUIT_ECHO = Object.freeze({ name: "Closed Circuit", cost: 2, trigger: "hit", module: "bruCircuit", creature: TRIO_NAME, text: CLOSED_CIRCUIT_TEXT });
