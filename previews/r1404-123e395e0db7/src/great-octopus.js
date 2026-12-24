// The Aeromantle, a great octopus (Tim, 2026-12-18: "a big, well-articulated octopus monster... it can fly like a hot-air balloon... be in
// the water... wriggle across the land"; the bombastic, a-bit-scary-but-whimsical feel of the old voyage-and-wonder adventures: "fear of
// the unknown, but a bold sense of adventure"). A vast crimson-violet octopus with a cream underside and blue-green lamp spots, three
// ways of moving (it crawls and wriggles on land, swims half under at sea, and fills its mantle to drift up like a balloon, arms
// trailing), and a few sleek, clean-tech parts grown into it: an ivory pressure-jet siphon ringed in teal (the Siphon Lance), two arms
// sheathed in gleaming pale-gold sucker plates (the Plated Hammer and the Array Pulse) and one arm that carries a lamp-glass emitter
// along its length and at its tip (the laser tentacle: Searing Arc and Lantern Lash, its amber beam an arc-lamp's, not neon).
// Original design and name; no film, book or game creature.
//
// Its place: a roaming world beast of the shared claim pool (world-beasts.ts WORLD_BEASTS.greatOctopus, chance 0: it adds nothing to the
// pool's total and is picked as often as any other free beast, so it is exactly as rare as a regular world beast; it joins the pick as a
// late member, world-beasts.ts POOL_LATE, so every section an older beast would have claimed still goes to it unless the octopus takes it), met on any wild
// overworld section, explored or not, but never in a town, dungeon, interior or enclosed place (the pool's own rules). Coastal and sea
// ground is its own; inland it may claim only now and then (`OCTO_GROUND.inland`). Its POWER is not a world boss's: it is the
// attainable class of the Foundry Bailiffs and the lemurs, about the three Bailiffs together (OCTO_POWER, measured in
// tests/great-octopus.test.ts). Its hunt, retreat (home to open water), following, wounds and cooldown are the world beasts' own.
//
// This module is the data, the power, the pairing table and the save record: pure (it imports random.ts only). The runtime is
// octopus-moves.ts, the game hooks octopus-hooks.ts, the shared rig octopus-rig.ts, the art octopus-render.ts and
// close-view-beast-octopus.ts.
import { hashSeed } from "./random.js?v=r1404-123e395e0db7";

export const OCTO_KIND = "greatOctopus";
export const OCTO_NAME = "The Aeromantle";
export const isOctopus = (e) => e?.kind === OCTO_KIND;

// ---------------------------------------------------------------- the power (Tim: "about the same strength as the three robot bruisers combined")
// Its health is `hpShare` of the Stalker's (game.ts stalkerBaseVitals: the Foundry Bailiffs' reference) and its blow `damageShare` of
// the Stalker's; regional scaling is the world beasts' ramp (Wayfarer-tuned below ring 100, phased in to ring 150, Beast Torment on its
// blows). It is not a world boss: no evasive springs, no boss pacing. Measured against the trio and the Stalker (the power table in
// tests/great-octopus.test.ts): its health the Stalker's, as the trio's together (2026-12-19), a fight about 1.4 times the trio's
// and about the Stalker's damage taken a second.
export const OCTO_POWER = Object.freeze({ hpShare: 1, damageShare: 1.4, staggerResistance: .9, attackGap: .25 }); // hpShare: the Stalker's health (Tim, 2026-12-19; 2.2 before)

// ---------------------------------------------------------------- the numbers (every move's own; the attack rows below)
export const OCTO = Object.freeze({
  version: 1,
  scale: 2.1, // the Standard View size (the body is about two tiles across, its arms reach about three)
  turn: 2.4, // radians a second it turns toward its aim between moves
  // Its three ways of moving. `speed`: × its pace; `alt`: tiles up (the mantle's height in the sky); `sink`: how far under at sea.
  media: Object.freeze({ land: Object.freeze({ speed: .8 }), sea: Object.freeze({ speed: 1.2, sink: .28 }), sky: Object.freeze({ speed: .9, alt: 2.4, bob: .14 }) }),
  // The sky (Take to the Air, octoAscend): it fills its mantle over the wind-up and rises; aloft it drifts and lashes from above for at most
  // `time` s, then comes down (the Ballast Drop when it can, else it settles over `settle` s onto ground it may stand on). Not before `first`
  // s of fighting, not within `gap` s of its last landing. It goes up sooner when she keeps out of its reach (`far` tiles for `farFor` s),
  // when it cannot reach her (`stuck` s of failed steps) and, wounded below `hurt` of its health, more often (gap × `hurtGap`).
  sky: Object.freeze({ time: 11, first: 10, gap: 22, far: 7.5, farFor: 3, stuck: 1.5, hurt: .5, hurtGap: .6, settle: 1.2, rise: 1.2, gust: 2.2, gustPush: .9 }),
  // The Siphon Jet (its pacing, Tim 2026-12-18: health held under the Questing Beast's, as every world beast's): between its moves, when a
  // blade is swinging within `reach` tiles of it or a shot is within `shot` tiles and closing, it fires its siphon and shoots `dist` tiles
  // aside round her (a little back) over `time` s, untargetable, in a puff of ink; at most once every `every` s (`hurt` × that below half health).
  jetback: Object.freeze({ every: 1.6, hurt: .8, time: .45, dist: 3.4, reach: 3, shot: 2.6 }),
  // Grabs (the Eightfold Embrace, octoGrab): its front arm lashes out along a lane `reach` long and `width` either side (marked through
  // the wind-up); caught, she is lifted `lift` s, squeezed `ticks` times `every` s apart (`share` each) and drawn to the beak for the
  // end blow (`end` share), then dropped (`knock` s down). Each attack or dodge press takes `mash` s off the hold (never below `floor`);
  // no on-screen prompt. Held, she hangs `held` tiles up at the arm's tip, `carry` tiles before its middle.
  grab: Object.freeze({ reach: 4.6, width: .62, run: .45, lift: .4, ticks: 4, every: .5, share: .16, end: .34, knock: .8, mash: .22, floor: .35, guard: .8, whiff: .5, gap: 8, carry: 1.6, held: 1.2 }),
  sweep: Object.freeze({ radius: 3.0, arc: 150, push: .7 }), // Undertow Sweep: two arms sweep the marked arc, low (a jump clears it)
  slam: Object.freeze({ reach: 4.2, r: 1.15, track: .55 }), // Plated Hammer: the marked circle follows her for `track` of the wind-up, then locks
  bite: Object.freeze({ radius: 1.45, arc: 100 }), // Beak Rend: it rears and bites the marked arc before it
  ink: Object.freeze({ r: 2.4, life: 5, every: .6, share: .2, blind: 1.2, max: 2 }), // Ink Bloom: a cloud `life` s; inside, a sting each `every` s (`share`), blinded `blind` s
  pulse: Object.freeze({ rings: 2, gap: .45, from: 1, to: 5.5, travel: 1.1, band: .55 }), // Array Pulse: rings run out from the plates; a jump or a roll clears each
  jet: Object.freeze({ len: 8.5, width: .5, push: 1.2, track: .5 }), // Siphon Lance: the lane follows her for `track` of the wind-up, then the jet runs once
  // The laser tentacle (Tim, 2026-12-18: "laser slashes... otherwise there's no way he could even keep up with a whale with rockets").
  // Searing Arc (octoLaserArc): a charge glow climbs the arm, then a thin aim line sweeps the marked arc `arc` degrees wide out to `reach`
  // tiles, `sweep` s from one edge to the other; the beam strikes once where it crosses her. Lantern Lash (octoLaserLash): the emitter
  // drawn back, a thin aim line laid along the marked lane `len` long (it follows her for `track` of the wind-up), then a single lash.
  laser: Object.freeze({ arc: 120, reach: 6.5, sweep: .5, width: .35, len: 10, lashWidth: .32, track: .5, color: "#ffb347", core: "#fff1cf", aim: "rgba(255,196,120,.7)" }),
  // Sea: the Maelstrom pulls her toward it (`pull` tiles a second inside `r`) for `time` s; inside the eye (`eye`) a sting each `every`
  // s (`share`); a skiff's hull wears `hull` a sting. Rising Arms: `arms` rings round her (`ring` out), each `warn` s apart by `lag`.
  // Keel Breaker (only while she is aboard): a ring round her, then the hull takes `hull` and she takes the blow. Sounding Breach: it
  // goes under (untargetable) and its shadow runs at her; the breach circle locks `lock` s before it comes up.
  whirl: Object.freeze({ r: 3.6, eye: 1.1, pull: .95, time: 3.2, every: .5, share: .18, hull: 2 }),
  rise: Object.freeze({ arms: 4, ring: 1.5, r: .9, warn: .75, lag: .35 }),
  keel: Object.freeze({ r: 1.35, hull: 24 }),
  sound: Object.freeze({ dive: .6, run: 1.2, lock: .55, r: 1.6, speed: 4.5 }),
  // Sky: the Sky Lash (a trailing arm whips down a lane), Ink Rain (`drops` circles round her, `warn` s each, `lag` apart) and the
  // Ballast Drop (the mantle vents and it falls on the marked circle, which follows her for `track` of the wind-up).
  lash: Object.freeze({ len: 5.6, width: .55 }),
  rain: Object.freeze({ drops: 7, spread: 2.6, r: .62, warn: .7, lag: .14 }),
  drop: Object.freeze({ r: 1.9, track: .5, fall: .35, reach: 6 }),
  // The hatch entry (octopus-hooks.ts spawnFromHatch: the sky-whale's bomb bay opens and it slithers out): out over `slither` s
  // (untargetable), then it falls from `alt` onto a circle marked through the fall (`fall` s) and lands with a slam of `share`.
  hatch: Object.freeze({ slither: 1.1, fall: .7, r: 1.7, share: .6 }),
  // Separation from kin and allies (the whale, when one is wired): never closer than `apart` tiles.
  apart: 2.5,
  text: Object.freeze({
    rise: "Its mantle swells like a sail filling, and the great octopus lifts off the ground.",
    land: "It vents its mantle and comes down hard.",
    grab: "An arm as thick as a mast wraps round you and lifts you up!",
    squeeze: "It squeezes!",
    slipped: "You wrench yourself out of its coils!",
    bitten: "It drags you to its beak and bites!",
    ink: "A cloud of ink blooms round you. You cannot see!",
    keel: "Its arms close round your hull!",
    flare: "It shoots a column of glowing ink high into the sky. Something answers.",
    hatch: "A hatch opens overhead, and something enormous slithers out.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage; `big`: the heavy hits; the rest are chip. `media`: where it can use the move. `transition`: it changes medium.
// Every move is marked before it lands; nothing is unmarked or undodgeable.
const L = "land", S = "sea", A = "sky";
export const OCTO_ATTACKS = Object.freeze({
  octoSweep: { id: "octoSweep", name: "Undertow Sweep", range: [0, 3.3], cooldown: 3.2, windup: .65, active: .35, recover: .5, damage: 0.7, media: [L, S], jumpable: true, tags: ["melee"], text: "Two arms coil back and sweep the marked arc low along the ground. Jump it, or roll out of it." },
  octoSlam: { id: "octoSlam", name: "Plated Hammer", range: [1.4, 4.6], cooldown: 5.2, windup: .9, active: .3, recover: .6, damage: 0.8, big: true, media: [L], tags: ["melee", "ground"], text: "A gold-plated arm rears high over the marked circle; the circle follows you, then holds. Get out before it falls." },
  octoGrab: { id: "octoGrab", name: "Eightfold Embrace", range: [1.4, 4.8], cooldown: 14, windup: .9, active: 4.4, recover: .8, damage: 1, media: [L, S], tags: ["grab", "melee"], text: "Its front arm coils and lashes out along the marked lane to seize you, squeeze you and drag you to its beak. Roll out of the lane. Caught, struggle free." },
  octoInk: { id: "octoInk", name: "Ink Bloom", range: [0, 7], cooldown: 13, windup: .75, active: .3, recover: .5, damage: 1, media: [L, S], tags: ["ranged", "ground"], text: "Its siphon turns on you; the ring where the ink will bloom is marked. Inside the cloud you are blinded and stung. Leave it." },
  octoBite: { id: "octoBite", name: "Beak Rend", range: [0, 2.3], cooldown: 4.2, windup: .75, active: .25, recover: .55, damage: 0.76, big: true, media: [L, S], tags: ["melee"], text: "It rears up on its arms to bare its beak and bites the marked arc before it. Step aside or behind." },
  octoPulse: { id: "octoPulse", name: "Array Pulse", range: [0, 5], cooldown: 12, windup: 1, active: 1.6, recover: .6, damage: 0.5, media: [L], jumpable: true, tags: ["ground"], text: "Its plated arms press the ground and their sucker plates glow; rings of force run out from them one after another. Jump or roll through each ring." },
  octoJet: { id: "octoJet", name: "Siphon Lance", range: [2, 8.5], cooldown: 8, windup: 1, active: .6, recover: .6, damage: 0.85, media: [L, S, A], tags: ["ranged"], text: "Its ivory siphon glows and draws a bead on you; the lane follows you, then holds, and a jet of water at a terrible pressure runs down it. Step off the line." },
  octoLaserArc: { id: "octoLaserArc", name: "Searing Arc", range: [0, 6.5], cooldown: 6, windup: .95, active: .55, recover: .55, damage: .75, big: true, media: [L, S, A], tags: ["ranged", "laser"], text: "A lamp-glass glow climbs its laser arm, and a thin amber line sweeps the marked arc to show the cut; then the beam sweeps it. Get out of the arc, or roll as the beam reaches you." },
  octoLaserLash: { id: "octoLaserLash", name: "Lantern Lash", range: [2, 10], cooldown: 9, windup: .9, active: .3, recover: .55, damage: .85, big: true, media: [L, S, A], tags: ["ranged", "laser"], text: "Its laser arm draws back and a thin amber line is laid along the marked lane toward you; it follows you, then holds, and the arm lashes a beam down it. Step off the line." },
  octoAscend: { id: "octoAscend", name: "Take to the Air", range: [0, 99], cooldown: 6, windup: 1.3, active: 1.2, recover: .3, damage: 0.2, media: [L, S], transition: A, tags: ["ground"], text: "Its mantle swells like a balloon and the ring round it is marked: a gust throws you back as it lifts off." },
  octoWhirl: { id: "octoWhirl", name: "Maelstrom", range: [0, 6.5], cooldown: 15, windup: 1, active: 3.2, recover: .6, damage: 1, media: [S], tags: ["ground", "pull"], text: "It spins in the water and the whirlpool round it is marked; the current drags you toward its eye, which stings. Swim or sail out of the ring." },
  octoRise: { id: "octoRise", name: "Rising Arms", range: [1, 8], cooldown: 9, windup: .5, active: 2.1, recover: .5, damage: 0.55, media: [S], tags: ["ground"], text: "Its arms go under; rings mark where each will burst up round you, one after another. Keep moving out of them." },
  octoKeel: { id: "octoKeel", name: "Keel Breaker", range: [0, 4.6], cooldown: 16, windup: 1.05, active: .5, recover: .8, damage: 0.55, media: [S], needsBoat: true, tags: ["ground"], text: "Its arms reach for your hull; the ring round your skiff is marked. Sail out of it before they close." },
  octoSound: { id: "octoSound", name: "Sounding Breach", range: [2, 9], cooldown: 12, windup: .6, active: 1.9, recover: .7, damage: 0.85, big: true, media: [S], tags: ["ground", "dive"], text: "It sinks out of sight and its shadow runs at you under the water; the circle where it will breach is marked and then holds. Get out of it." },
  octoLash: { id: "octoLash", name: "Sky Lash", range: [1, 5.6], cooldown: 3.5, windup: .65, active: .3, recover: .5, damage: 0.7, media: [A], tags: ["melee"], text: "A trailing arm swings back over its mantle and whips down along the marked lane. Step off it." },
  octoRain: { id: "octoRain", name: "Ink Rain", range: [0, 8], cooldown: 10, windup: .6, active: 1.6, recover: .5, damage: 0.4, media: [A], tags: ["ranged", "ground"], text: "It sprays ink into the air above you; each drop's landing circle is marked before it falls. Weave between them." },
  octoDrop: { id: "octoDrop", name: "Ballast Drop", range: [0, 6], cooldown: 14, windup: 1.1, active: .6, recover: 1, damage: 0.85, big: true, media: [A], transition: L, tags: ["ground", "leap"], text: "Its mantle vents with a roar and the circle under it is marked; it follows you, then holds, and the octopus falls on it. Get out of the circle." },
  octoFlare: { id: "octoFlare", name: "Signal Flare", range: [0, 99], cooldown: 60, windup: 1.2, active: .6, recover: .5, damage: 0, media: [L, S, A], tags: ["summon"], text: "It points its siphon at the sky and shoots up a column of glowing ink: it is calling for help." },
});
export const OCTO_MOVES = Object.freeze(Object.keys(OCTO_ATTACKS));
export const OCTO_GRABS = Object.freeze(["octoGrab"]);
// The laser tentacle's moves: its answer to rockets in a rival fight (octopus-hooks.ts OCTO_RIVAL_KIT).
export const OCTO_LASER_MOVES = Object.freeze(["octoLaserArc", "octoLaserLash"]);
// The media a move works in.
export const octoMoveIn = (id, medium) => !!OCTO_ATTACKS[id]?.media?.includes(medium);

// ---------------------------------------------------------------- its ground in the claim pool (world-beasts.ts worldBeastFor)
// The pool asks whether a beast has ground in a section a fresh claim could stand on. The octopus's own: a section with at least
// `coast` tiles of sea (ocean or deep ocean) or `lake` tiles of lake water, standing in the sea or by it. Inland (neither) it claims
// only when its hashed roll for that section and hunt (`inland` of the time) allows: rare, never never. Pure and deterministic.
export const OCTO_GROUND = Object.freeze({ version: 1, coast: 40, lake: 60, inland: .15, waterKinds: Object.freeze(["ocean", "deepOcean"]), lakeKinds: Object.freeze(["lakeWater"]) });
export function octoWaterTiles(map) {
  let sea = 0, lake = 0; for (const t of map?.tiles || []) { if (!t || t.structure || t.buildingId) continue; if (OCTO_GROUND.waterKinds.includes(t.kind)) sea++; else if (OCTO_GROUND.lakeKinds.includes(t.kind)) lake++; }
  return { sea, lake };
}
export function octoCoastal(map) { const w = octoWaterTiles(map); return w.sea >= OCTO_GROUND.coast || w.lake >= OCTO_GROUND.lake; }
export function octoInlandRoll(seed, cycle, rx, ry) { return (hashSeed(`${seed}:great-octopus:inland:v${OCTO_GROUND.version}:${cycle}:${rx}:${ry}`) % 1000) / 1000; }
export function octoGroundHere(map, seed, cycle, rx, ry) { return octoCoastal(map) || octoInlandRoll(seed, cycle, rx, ry) < OCTO_GROUND.inland; }

// ---------------------------------------------------------------- the rare pairings with the sky-whale (Tim, 2026-12-18)
// Two separate creatures, each met alone most of the time; once in a while together. Per hunt, hashed on the seed and the spawn id (so
// the same hunt is always the same pairing, across reloads): `released` (the whale opens its bomb bay and the octopus slithers out as
// its ally: rolled on the WHALE's hunt, octopus-hooks.ts spawnFromHatch), `calledIn` (an octopus fighting her may fire the Signal Flare
// to call the whale: rolled on the octopus's hunt), `rivals` (the two fight each other: rolled on either). Per mille; the rest alone.
// The one table for both beasts (2026-12-19, the sky-and-sea release): the whale's hunt rolls `released` or `rivals`, the octopus's
// hunt `calledIn` or `rivals`, each once (its side and its spawn id), and the rest are met alone: about one hunt in twelve either way.
export const OCTO_PAIRING = Object.freeze({ version: 1, perMille: Object.freeze({ released: 45, calledIn: 50, rivals: 35 }), flareBelow: .6 });
export function octoPairingFor(seed, spawnId, side = "octopus") {
  const P = OCTO_PAIRING.perMille, r = hashSeed(`${seed}:octo-whale-pairing:v${OCTO_PAIRING.version}:${side}:${spawnId}`) % 1000;
  const own = side === "whale" ? P.released : P.calledIn;
  if (r < own) return side === "whale" ? "released" : "calledIn";
  if (r < own + P.rivals) return "rivals";
  return "alone";
}

// ---------------------------------------------------------------- tuning (game.ts hands the Stalker's base vitals, after tuneWorldBeast)
export function tuneOctopus(c, ref) {
  const P = OCTO_POWER, hp = Math.max(1, Math.round((Number(ref?.hp) || 1) * P.hpShare)), damage = Math.max(1, Math.round((Number(ref?.damage) || 1) * P.damageShare));
  Object.assign(c, { octopus: true, boss: false, evasive: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, speedMultiplier: 1, octoBaseSpeed: 1, packName: OCTO_NAME,
    scale: OCTO.scale, baseScale: OCTO.scale, bodyRadius: .38 + (OCTO.scale - 1) * .3 });
  return c;
}

// ---------------------------------------------------------------- the save record
// save.greatOctopus (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, paid: [hunt ids],
// felled } — its spoils (OCTO_SPOILS) are paid once per hunt id (`world-beast:greatOctopus:<cycle>`), so a reload never pays twice;
// the world beasts' own record (save.worldBeasts.greatOctopus) holds its hunt, cooldown and wounds. At most `keep` ids.
export const OCTO_SAVE = Object.freeze({ keep: 200 });
// Its spoils on top of the world beasts' bounty (the WORLD_BEASTS row's rewardMarks, set lower than a world boss's): Bailiff-class.
export const OCTO_SPOILS = Object.freeze({ weaponSphere: 1, armorSphere: 1 });
const idList = (a, max) => Array.isArray(a) ? [...new Set(a.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-max) : [];
export function ensureOctopusState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.greatOctopus && typeof save.greatOctopus === "object" && !Array.isArray(save.greatOctopus) ? save.greatOctopus : {};
  save.greatOctopus = { ...raw, v: 1, paid: idList(raw.paid, OCTO_SAVE.keep), felled: Math.max(0, Math.floor(Number(raw.felled) || 0)) };
  return save.greatOctopus;
}
export const octoPaid = (save, id) => Array.isArray(save?.greatOctopus?.paid) && save.greatOctopus.paid.includes(id);
export function noteOctoPaid(save, id) { const S = ensureOctopusState(save); if (!S || typeof id !== "string" || !id || S.paid.includes(id)) return false; S.paid.push(id); if (S.paid.length > OCTO_SAVE.keep) S.paid.splice(0, S.paid.length - OCTO_SAVE.keep); S.felled++; return true; }

// ---------------------------------------------------------------- its Echo: Eight Minds (Tim, 2026-12-18: "something that lets you build hybrid builds")
// An octopus thinks with every arm. While set: every weapon, tool and skill that scales with a stat also scales with her HIGHEST of Might,
// Focus and Finesse at `share` of its per-rank value, when that beats the piece's own scaling (the larger, never the sum), capped at
// what the piece's own stat would read with all her points in it (items.ts eightMindsRanks, read through scalingRanks by game.ts
// scaledBonus and spellPower). It rescues a hybrid build (a Focus build swinging a Might hammer, a Finesse build casting Focus spells)
// and never replaces a pure one. Given with the octopus's first fall (certain, as every world beast's Echo), once: save.echoes.owned.
export const EIGHT_MINDS = Object.freeze({ id: OCTO_KIND, share: .6, cost: 2 });
export const EIGHT_MINDS_TEXT = `Every weapon, tool and skill also scales with your highest of Might, Focus and Finesse at ${Math.round(EIGHT_MINDS.share * 100)}% of its usual strength a point, whenever that is more than its own stat gives (never both). It never gives more than the piece's own stat would with all your points in it.`;
export const EIGHT_MINDS_ECHO = Object.freeze({ name: "Eight Minds", cost: EIGHT_MINDS.cost, trigger: "passive", module: "eightMinds", passive: true, certain: true, creature: OCTO_NAME, text: EIGHT_MINDS_TEXT });
