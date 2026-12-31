// The Joka (Tim, 2026-12-29: "a giant reptile ... slow lumbering, hulking, has a good health pool and does decent damage"): an
// upright reptile titan that walks the ash lands and the burning coasts, dragging its tail. An original design (world-beast id `kaiju`, the
// brief's shared id; the player only ever reads "the Joka"): no borrowed names, art or levels.
//
// Its look (an original reworking of Tim's palette direction):
// - a heavy upright body on two column legs, a long tail that drags, short clawed arms; near-black hide with a moss-green sheen, pebbled;
// - along the spine, a staggered double row of white bone TINES: short sickle hooks raked back toward the tail, alternating left and right,
//   shrinking down the tail (not plates, not leaves);
// - the tail ends in a RAKE: a fan of five splayed white bone barbs;
// - from its shoulders rise two forged-iron SPEARS: long, hammered, banded dark-iron spikes raked back and up like a pair of pikes driven
//   into it, their roots glowing like a forge where they enter the hide (their tips carry the Spike Conduit's arc);
// - on its brow, an amber PLOUGHSHARE horn: one broad, flat, forward-hooked blade with a notched edge, made for ploughing a furrow;
// - its underside is banded with rust-red SCUTES from throat to tail root, overlapping like a crocodile's belly, their dark seams glowing
//   ember when it breathes fire (no smooth plate);
// - white claws on its feet and hands; ember eyes.
//
// The twist: a slow titan with two quick blows. It walks at a lumber and turns slowly (`walk`), so she can circle it; only the Shoulder
// Charge and the Body Slam are fast. Every move is telegraphed (a lane, a cone, a ring, an arc) and built round her infinite dodge:
// the beam sweeps (she must cross it or outrun it), the furrows and scorches deny ground for a few seconds, the conduit bolts home.
//
// Kin (Tim, 2026-12-29, later message): with the two great cats of the new beasts (world-beasts.ts NEW_BEAST_KIN), a fight with any one
// of them may draw the others in (beast-kin.ts). It joins its two kin only (never the Stalker's or the Questing Beast's fights).
//
// Where: the world-beast pool from POOL version 5 (world-beasts.ts POOL_JOIN: a journey's sections on an older version claim exactly as
// before), ring `minDepth` out, Aperture tier KAIJU_APERTURE; everywhere, and most on and near the ash lands and the coasts (KAIJU_POOL).
// It goes home to the ash lands, walking through everything.
//
// This module is data: its numbers (KAIJU), moves (KAIJU_ATTACKS, spread into monster-pack.ts ATTACK_MODULES), world-beast row
// (KAIJU_PROFILE), pool joining (KAIJU_POOL), its art's sizes (KAIJU_VIEW) and its Echo, Titan Tread (TITAN_TREAD, TITAN_TREAD_ECHO).
// The runtime is kaiju-moves.ts, the game hooks kaiju-hooks.ts, the Standard View art kaiju-render.ts and the Close View body
// close-view-beast-kaiju.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1562-dd3863d6616c";

export const KAIJU_KIND = "kaiju";
export const KAIJU_ID = "kaiju"; // its world-beast id (WORLD_BEASTS key), its pack kind and its Echo's id
export const KAIJU_NAME = "The Joka";
export const isKaiju = (e) => e?.kind === KAIJU_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.kaiju)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched). Its vitals are a world beast's
// (beastProfileVitals: the Wayfarer-only tuning below ring 100 phased into the region's by 150, and Beast Torment, as for every world
// beast): a big health pool (the Briar Stag's and the Ashen Moth's, the largest of the walking beasts), blows at the dragons' share.
export const KAIJU_PROFILE = Object.freeze({
  kind: KAIJU_KIND, name: KAIJU_NAME, chance: 0, minDepth: 8, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 80, hpPerLevel: 36, damageShare: .24, speed: .8, attackGap: .3, staggerResistance: 1, rewardMarks: 225, rewardPerLevel: 22,
  home: "firelands", retreatMoves: "through",
  flee: "The Joka turns, slow as a landslide, and walks away toward the ash lands, its tail ploughing a furrow behind it.",
  homeLine: "Out in the ash lands the Joka lowers itself into a bed of cinders, the forge-glow at its shoulders fading to a dull red. It is home.",
  arrive: "The ground thuds, and thuds again. Something taller than a house comes over the rise on two legs, iron spears standing from its shoulders, a horn like a ploughshare on its brow. The Joka is here.",
  slain: "The Joka sways, and the glow goes out of its shoulders. It falls like a tower, and the ground under you jumps.",
  gone: "The Joka has had enough of you. It turns its back and walks on, each step a dull drum, toward the ash lands.",
});
export const KAIJU_APERTURE = 7; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the Sidelong's and the Stormwheel's

// ---------------------------------------------------------------- its home ground (world-beasts.ts POOL_JOIN, POOL version 5)
// A section of one of biomeFor's `biomes` (the coasts), or of one of the landscape regions `regions` at version `regionVersion` (the
// volcanic lands and the ember lands). `version` names its pool roll's stream.
export const KAIJU_POOL = Object.freeze({ version: 1, biomes: Object.freeze(["coast"]), regions: Object.freeze(["volcanic", "emberlands"]), regionVersion: 5 });

// ---------------------------------------------------------------- the numbers (every one here, for tuning after a phone try)
export const KAIJU = Object.freeze({
  version: 1,
  radius: 1.25, // its body radius for blows (tiles)
  // walking (the lumber): tiles a second, radians a second it turns, the distance it closes to, how far it sees, the inset from the
  // section's edge; its gait (presentation): tiles a stride
  walk: Object.freeze({ speed: .95, turn: 1.05, standoff: 2.6, sight: 13, inset: 2, stride: 1.5 }),
  first: 1.3, // s before its first move once roused
  // The walking tremor (Tim, 2026-12-29: "whenever he walks... an earth-shaking attack... it won't do serious damage, but it'll always do
  // damage... the whole square"): while it walks or turns between moves (never in a charge, a hop or any other move), every `step` tiles
  // of footfall (a turn counts `turnTiles` tiles a radian) sends a tremor through the whole section: `share` of her maximum health,
  // certain (no dodge or jump clears it: the ground itself shakes; it never drops her below 1 health), at most once every `gap` s.
  // Only while it is roused and she is within `reach` tiles (the section). Felt as a shake of `shake` (none with Screen shake off or
  // reduced motion: the renderer's rule), always seen as a ring `ring` tiles round the foot and dust across the floor round her for
  // `dust` s, and heard as its deepest tread (battle-sfx.ts footApato).
  tremor: Object.freeze({ step: .75, turnTiles: .7, share: .012, gap: .55, reach: 48, shake: .06, ring: 1.7, dust: .7 }),
  gap: .85, // s it waits between one move and the next
  // a stagger (a big hit on it, the shared stagger rule): it does not flinch from ordinary blows (staggerResistance 1)
  // 1. Breath Beam: its throat seams light over the wind-up; then a beam `length` tiles long and `half` tiles either side of its line
  // sweeps `sweep` radians across her (starting `lead` radians to one side of her, hashed) over `time` s; it scorches `share` of the move's
  // damage every `tick` s she stands in it; behind its line `scorch` burning strips lie on the ground (bounded: the pool's `caps.scorch`),
  // each `len` long and `r` wide, for `life` s, a burn of `burnShare` of the move's damage every `burnTick` s to one who stands in one.
  beam: Object.freeze({ length: 9, half: .55, sweep: 1.5, lead: .75, time: 1.7, tick: .25, share: .2, every: .22, len: 1.6, r: .55, life: 4, burnShare: .07, burnTick: .5, track: .5 }),
  // 2. Shoulder Charge: the lane follows her for the first `track` of the wind-up, then holds; it charges `dist` tiles at `speed` tiles
  // a second, led by its left or right spear (in turn), striking within `hit` tiles of its line.
  shoulder: Object.freeze({ dist: 6.5, speed: 13, hit: 1.15, track: .65, width: 1.1 }),
  // 3. Spike Conduit: an arc builds between its spear tips over the wind-up; then `bolts` bolts, `every` s apart, leave the arc at
  // `speed` tiles a second, homing `home` radians a second for at most `range` tiles, each striking within `r` of her. The spot each
  // will home on first is marked as it is loosed.
  conduit: Object.freeze({ bolts: 5, every: .32, speed: 6.2, home: 2.6, spread: .7, range: 13, r: .42, life: 3, aim: .62 /* its aim ring's stay (.55, a literal, before the world-beast tell floor) */ }),
  // 4. Conduit Zap: it plants its feet and the arc stands; `strikes` strikes, `every` s apart, each marked `warn` s on the spot where she
  // stands as its mark begins (it follows her), then strikes within `r`.
  zap: Object.freeze({ strikes: 5, every: .5, warn: .7, follow: .45, r: 1.05, live: .2 }),
  // 5. Grab and Throw: one hand reaches into a marked cone `reach` tiles deep, `arc` radians wide (the cone follows her for the first
  // `track` of the wind-up). Caught (a blow: the grab), she is held fast and lifted for `hold` s (each attack or dodge pressed takes
  // `mash` s off, down to `floor` s; no prompt, she simply mashes); then thrown (a second blow on landing: `throwShare` of the move's
  // damage): at the nearest other creature within `seek` tiles (it gets a blow on her, `foeShare` of its own damage), else `dist`
  // tiles along its facing.
  grab: Object.freeze({ reach: 2.9, arc: 1.25, track: .55, hold: 1.5, mash: .22, floor: .4, lift: .8, dist: 5.5, seek: 9, throwShare: .55, foeShare: 1, flight: .45 }),
  // 6. Body Slam: it crouches (the circle follows her for the first `track` of the wind-up), hops `height` tiles high to the circle's
  // centre (at most `reach` tiles away) over `air` s, and slams down within `r`; a shock ring runs out to `ring` tiles over `ringTime`
  // s (its edge strikes within `band`, `ringShare` of the move's damage).
  slam: Object.freeze({ track: .7, reach: 6, air: .55, height: 1.8, r: 2.1, ring: 4.2, ringTime: .45, band: .45, ringShare: .4 }),
  // 7. Tail Whip: it turns side-on and sweeps its tail round an arc `arc` radians, `reach` tiles out, centred behind-and-beside it toward
  // her; swept in `sweep` s.
  tail: Object.freeze({ arc: 3.6, reach: 4, inner: .9, sweep: .38 }),
  // 8. Horn Charge: head down, horn lit, the lane (`width` wide) follows her for the first `track` of the wind-up; it charges `dist`
  // tiles at `speed`; a furrow of `furrows` burning trench segments opens behind it along its path (the pool's `caps.furrow`), each
  // `r` round for `life` s, a burn of `burnShare` of the move's damage every `burnTick` s to one who stands in one.
  horn: Object.freeze({ dist: 8.5, speed: 9.5, hit: 1.25, track: .6, width: 1.2, furrows: 8, r: .62, life: 4.5, burnShare: .1, burnTick: .5 }),
  // 9. Horn Slash: it swings its head down and a crescent of light flies along a marked lane at `speed` for `range` tiles, `half` tiles
  // either side of its line, `depth` deep.
  slash: Object.freeze({ speed: 10, range: 10, half: 1.15, depth: .45, track: .7 }),
  // Its pools (bounded, made once on the creature, e.kjFx): ground marks, scorches and furrows, bolts, zaps, one crescent, bursts.
  caps: Object.freeze({ marks: BEAST_TELL_KINDS.kaiju.cap /* its tells (beast-tells.ts; 6 before) */, scorch: 10, furrow: 8, bolts: 5, zaps: 5, crescent: 1, bursts: 8 }),
  text: Object.freeze({
    beam: "Its scutes glow like a forge: the Joka is about to breathe!",
    grab: "It snatches you up in one great hand!",
    thrownAt: "It hurls you into another creature!",
    freed: "You tear free and fall.",
    horn: "It lowers its ploughshare horn and paws the ground.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (the shared world-beast calibration, BEAST_THREAT): the big hits are the Shoulder Charge, the Body Slam and the
// Horn Charge (two or three take a strong build); the grab's two blows together, the Horn Slash and the Tail Whip are heavy; the beam,
// the bolts, the zaps, the scorches and the furrows chip. Wind-ups are the base ones (the world-beast pacing stretches them:
// monster-pack.ts packWindupScale). Only the Shoulder Charge and the Body Slam wind up quickly (Tim: "those are kind of his faster moves").
export const KAIJU_ATTACKS = Object.freeze({
  kjBeam: { id: "kjBeam", name: "Breath Beam", range: [0, 9.5], cooldown: 7, windup: 1.15, active: 1.7, recover: .9, damage: .9, tags: ["ranged", "fire", "beam"], text: "Its belly scutes glow like a forge and it opens its jaws: a beam of fire sweeps across the marked cone, and the ground it crosses burns for a few seconds. Roll through the beam, or get behind it." },
  kjShoulder: { id: "kjShoulder", name: "Shoulder Charge", range: [1.5, 7], cooldown: 6, windup: .45, active: .55, recover: .7, damage: 1.3, big: true, tags: ["charge"], text: "Quick: it drops one iron-speared shoulder and charges down the marked lane. Dodge sideways the moment the lane locks." },
  kjConduit: { id: "kjConduit", name: "Spike Conduit", range: [3, 13], cooldown: 9, windup: .95, active: 1.9, recover: .6, damage: .45, tags: ["ranged", "lightning"], text: "An arc crackles between its shoulder spears and bolts leap from it, curving after you. Keep moving and roll as they close." },
  kjZap: { id: "kjZap", name: "Conduit Zap", range: [0, 12], cooldown: 11, windup: .8, active: 2.8, recover: .7, damage: .6, tags: ["ground", "lightning"], text: "It plants its feet and the arc between its spears stands: lightning strikes where you stand, again and again, each strike marked a moment before. Keep moving." },
  kjGrab: { id: "kjGrab", name: "Grab and Throw", range: [0, 3.1], cooldown: 9, windup: .8, active: .3, recover: .8, damage: .8, tags: ["melee", "grab"], text: "It reaches into the marked cone with one great hand. Caught, it lifts you and throws you, at another creature if one is near. Mash attack or dodge to tear free sooner." },
  kjSlam: { id: "kjSlam", name: "Body Slam", range: [0, 6], cooldown: 8, windup: .5, active: .7, recover: 1, damage: 1.3, big: true, tags: ["leap", "ground"], text: "Quick: it crouches and hops onto the marked circle; a shock ring runs out from where it lands. Roll out of the circle, then through the ring." },
  kjTail: { id: "kjTail", name: "Tail Whip", range: [0, 4.2], cooldown: 6, windup: .75, active: .45, recover: .6, damage: .95, tags: ["melee"], text: "It turns side-on and sweeps its rake-tipped tail round the marked arc. Roll through it, or step in close to its hip." },
  kjHorn: { id: "kjHorn", name: "Horn Charge", range: [2, 9], cooldown: 10, windup: .95, active: 1, recover: 1, damage: 1.35, big: true, tags: ["charge", "fire"], text: "It lowers its ploughshare horn and charges down the marked lane, tearing a burning furrow in the earth behind it. Get off the lane, and off the furrow." },
  kjSlash: { id: "kjSlash", name: "Horn Slash", range: [2, 10], cooldown: 7, windup: .7, active: 1, recover: .6, damage: 1.05, tags: ["ranged"], text: "It swings its head down and its horn throws a crescent of light along the marked lane. Roll through it or step aside." },
});
export const KAIJU_MOVES = Object.freeze(Object.keys(KAIJU_ATTACKS));
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random). The beam most (Tim: "he can shoot it off at
// any time").
export const KAIJU_WEIGHTS = Object.freeze({ kjBeam: 4, kjShoulder: 3, kjConduit: 2, kjZap: 2, kjGrab: 3, kjSlam: 3, kjTail: 3, kjHorn: 2, kjSlash: 3 });

// ---------------------------------------------------------------- its art's sizes and colours (kaiju-render.ts, close-view-beast-kaiju.ts)
// `height` tiles tall standing; drawn at `lift` of the tile per tile up; `tines` dorsal tines a side; the spear's length.
export const KAIJU_VIEW = Object.freeze({ height: 4.6, lift: .8, tines: 7, spear: 1.7, tail: 3.4, scale: 1 });
// An original palette: near-black hide with a moss sheen, bone-white tines, rake and claws, rust-red belly scutes, an amber horn, forged
// iron spears with forge-orange roots, an electric conduit, ember eyes.
export const KAIJU_ART = Object.freeze({
  hide: "#1f2a22", hideDark: "#0d120e", hideLit: "#3d5a40", moss: "#4f6e45", scute: "#8a3a22", scuteDark: "#4e1d12", scuteLit: "#b8573a",
  bone: "#ece8dc", boneShade: "#b8b2a0", horn: "#e2a632", hornDark: "#9a6516", iron: "#3c3f45", ironLit: "#7a7f88", ironDark: "#1b1c20",
  forge: "#ff8a2a", ember: "#ffb347", eye: "#ffcf5a", arc: "#bfe8ff", arcCore: "#ffffff", fire: "#ff7a1e", fireCore: "#fff2b0",
});

// ---------------------------------------------------------------- its kin join (kaiju-kin.ts; Tim, 2026-12-29: "if you're fighting one of
// them, there's a good chance that the other ones will show up and attack")
// The Joka's side of the kin join: when she fights one of its kin (world-beasts.ts NEW_BEAST_KIN: Lumenlynx or Gnashmane, on its own
// hunt and roused), one roll a fight (hashed from the seed, the kin's id and its hunt's cycle) below `chance` brings the Joka in (never
// into the Stalker's or the Questing Beast's fights: its kin only). It comes `delay` s into the fight (a hashed point in the range):
// first heard (`warn` s before: a roar, the ground shaking, its arrival spot marked `ring` tiles from her), then it walks in. Only while
// its own hunt is not under way elsewhere ("never in two places"), its Aperture tier open, no Joka already there, and fewer than
// `maxKin` kin joiners in the area (the shared marker `kinJoinOf`); none into an area holding `maxActors` creatures. It comes at `hp` of
// its world-beast health; felled, it pays as its own hunt's fall does (game.ts kinJoinerReward: its Echo once, its Forge-Iron, half the
// bounty, once a body; Tim, 2026-12-29), and when its kin falls, escapes or is gone it lingers
// `linger` s, then turns away, fading over `fade` s.
export const KAIJU_JOIN = Object.freeze({ version: 1, chance: .35, delay: Object.freeze([8, 16]), warn: 2.4, ring: 8, hp: .6, maxKin: 2, maxActors: 24, linger: 3, fade: 1.4,
  text: Object.freeze({ roar: "The ground shakes, and shakes again: the Joka has heard its kin, and it is coming!", arrive: "The Joka joins the fight!", leave: "With its kin gone, the Joka turns away." }) });

// ---------------------------------------------------------------- its Echo: Titan Tread (2 notches; Tim, 2026-12-29, replacing Conduit Arc:
// "I like Titan Tread, but it shouldn't be modest... it rewards you for not dodging... anything that makes me walk and be vulnerable
// needs a huge payoff")
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), by a Joka she fells when it came into another
// fight (game.ts kinJoinerReward), or on load for a Joka slain before (grantSlainEchoes). The runtime is kaiju-hooks.ts titanTreadTick.
// While she really walks (the stick off centre and her feet covering ground; never in a dodge, a dash, a roll, a jump, mounted, aboard or
// swimming), each `cadence` s of walking sends a tremor through every foe within `radius` tiles of her (at most `maxFoes`): `share` of her
// weapon's hit (game.artPower), a `stagger` s on ordinary foes; bosses and world beasts take the blow (it counts toward their poise as any
// blow does) but are never staggered by it. Momentum: each tremor in a row adds `ramp.per` to the multiplier, up to `ramp.max` (×1.9 after
// 6). A dodge, a dash, or a hard hit (more than `hard` of her maximum health in one frame) resets it to ×1; a light hit does not. Standing
// still holds the count for `idle` s, then it resets. At full Momentum every `quake.every`th tremor is a Quake: its ring `quake.radius` ×
// as wide and a knockdown of `quake.knock` s on ordinary foes. Seen as a ground ring and dust round her feet (a fixed pool of `rings`),
// felt as a small shake (`shake`, `quake.shake`; none with Screen shake off, reduced motion or safe mode: the renderer's rule) and heard
// as a soft tread.
export const TITAN_TREAD_ECHO_ID = KAIJU_ID;
export const TITAN_TREAD = Object.freeze({
  cadence: .95, radius: 3.5, share: .7, maxFoes: 12, stagger: .35, minStep: .3, // minStep: tiles a second her feet must cover to count as walking
  ramp: Object.freeze({ per: .15, max: .9 }), hard: .1, idle: 3,
  quake: Object.freeze({ every: 4, radius: 1.5, knock: .9, shake: .12 }),
  shake: .045, rings: 4, life: .55, dust: 6, color: "#c9a86a", quakeColor: "#ff9a3a",
});
export const TITAN_TREAD_TEXT = `While you walk (not dodging or dashing), every step-beat (about one a second) sends a tremor through every foe within ${TITAN_TREAD.radius} tiles: ${Math.round(TITAN_TREAD.share * 100)}% of your weapon's hit and a short stagger (bosses only take the blow). Momentum: each tremor in a row hits ${Math.round(TITAN_TREAD.ramp.per * 100)}% harder, up to +${Math.round(TITAN_TREAD.ramp.max * 100)}%; a dodge, a dash or a heavy blow resets it. At full Momentum every ${TITAN_TREAD.quake.every}th tremor is a Quake: a wider ring that knocks ordinary foes down.`;
export const TITAN_TREAD_ECHO = Object.freeze({ name: "Titan Tread", cost: 2, trigger: "move", module: "titanTread", creature: KAIJU_NAME, certain: true, text: TITAN_TREAD_TEXT });
