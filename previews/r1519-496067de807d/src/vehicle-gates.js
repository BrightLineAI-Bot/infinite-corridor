// Vehicle progression (release 315; Tim, 2026-10-22, with his answers: "Infinite II" and "Infinite III" are the Aperture bands
// of those names, tiers 12 and 13; the skiff and the Tidemantle stay early). "you can't dive until you get to infinite 2...
// those quests don't become available until infinite 2"; "you can't get the submersible until you're at infinite 2 and...
// you've beaten either the void Walker or... the listener"; "you can't go underwater with a submersible until... infinite
// tier 3, and... to unlock underwater travel... you have to have beaten the void Walker and... the listener at least once";
// "infinite tier 3 and beyond... after you've unlocked the second gate with the listener... take the submersible on land";
// "whenever you have unlocked the... fourth or fifth gate... a drone" (2026-12-21: "six listener kills get you the drone": from the fourth Gate reached). Gates are the Gate's climbs (far-array.ts; release 704:
// the Gate at tier g climbs after g more Listener kills, so the second Gate opens on the third kill). Pure rules; boats.ts, diving.ts and game.ts ask these.
import { apertureTier } from "./world.js?v=r1519-496067de807d";
import { listenerKills } from "./stages.js?v=r1519-496067de807d";
import { ROBOT_GATE } from "./crater-gate.js?v=r1519-496067de807d"; // the robot's gate, shared with the Canyon craters and Shale's quest (2026-11-30)

export const VEHICLE_GATES = { diveTier: 12, subTier: 12, underwaterTier: 13, mechTier: ROBOT_GATE.tier, mechGates: ROBOT_GATE.gates, droneGates: 3 }; // Gates opened (far-array.ts: the Gate at tier g climbs after g more Listener kills)
const TIER_NAMES = { 12: "Infinite II", 13: "Infinite III" };
const tierOf = (save) => apertureTier(save?.perception?.aperture || 0);
const walkerSlain = (save) => (Number(save?.worldBeasts?.voidWalker?.slain) || 0) > 0;
const listenerSlain = (save) => listenerKills(save) > 0;
const gatesOpened = (save) => Math.max(0, (Number(save?.farArray?.gate) || 1) - 1); // the Gate starts at tier 1; each climb opens one

// Each returns { ok, why } — why names what is still missing.
export function diveGate(save) {
  const ok = tierOf(save) >= VEHICLE_GATES.diveTier;
  return { ok, why: ok ? "" : `Diving opens to you at the ${TIER_NAMES[VEHICLE_GATES.diveTier]} band of the Aperture.` };
}
export function subGate(save) {
  const tier = tierOf(save) >= VEHICLE_GATES.subTier, beaten = walkerSlain(save) || listenerSlain(save);
  return { ok: tier && beaten, why: tier && beaten ? "" : `A submersible needs the ${TIER_NAMES[VEHICLE_GATES.subTier]} band${tier ? "" : " (not yet reached)"} and the Void Walker or a Listener defeated${beaten ? "" : " (neither yet)"}.` };
}
export function underwaterGate(save) {
  const tier = tierOf(save) >= VEHICLE_GATES.underwaterTier, w = walkerSlain(save), l = listenerSlain(save), ok = tier && w && l;
  return { ok, why: ok ? "" : `Taking the submersible under needs the ${TIER_NAMES[VEHICLE_GATES.underwaterTier]} band${tier ? "" : " (not yet)"}, the Void Walker defeated${w ? "" : " (not yet)"} and a Listener defeated${l ? "" : " (not yet)"}.` };
}
export function mechGate(save) {
  const tier = tierOf(save) >= VEHICLE_GATES.mechTier, gates = gatesOpened(save) >= VEHICLE_GATES.mechGates, ok = tier && gates;
  return { ok, why: ok ? "" : `Walking the submersible ashore needs the ${TIER_NAMES[VEHICLE_GATES.mechTier]} band${tier ? "" : " (not yet)"} and the second Gate unlocked (${Math.min(gatesOpened(save), VEHICLE_GATES.mechGates)}/${VEHICLE_GATES.mechGates} Gates opened).` };
}
export function droneGate(save) {
  const ok = gatesOpened(save) >= VEHICLE_GATES.droneGates;
  return { ok, why: ok ? "" : `A drone answers once you reach the fourth Gate (${Math.min(gatesOpened(save), VEHICLE_GATES.droneGates)}/${VEHICLE_GATES.droneGates} Gates opened).` };
}

// The robot ashore (release 317; Tim: "take the submersible... on land... walk around... boost over chasms... higher defenses...
// your jump can be longer... hold jump and... boost... fly a little bit... everything else about your character still
// works"). The same frame item: pressed ashore (with mechGate) the first time it is spent to build the robot; after that the
// button calls it up and stows it. While it is up: its own `plate` takes hits first, the Wayfarer keeps `guard` less damage,
// and holding Jump in the air burns `boost` seconds of thrust (refilled at `boostRecharge`/s on the ground) to fly over
// chasms, water and lava. Plating regrows at `plateRegen`/s while stowed; broken, it cannot be called for `rebuild` s.
// State: save.mech = { built, active, plate, fuel, cooldown } (additive).
export const MECH = { plate: 60, guard: .1, boost: 1.6, boostRecharge: 1, plateRegen: 3, rebuild: 20, plateShare: .3 };
// The plating grows with the Wayfarer (Tim, 2026-12-11: "my power suit is just going off from time to time... turning off randomly,
// periodically"). `plate` was a flat 60, set when the Wayfarer had 60 health; at 1,658 health one blow broke it, and the suit spent
// most of every fight bare and re-forging, saying so every 20 s, which read as the suit switching off. Its full plating is now
// `plateShare` of maximum health, never less than `plate`, so nothing changes until 200 health. The regrowth while stowed and a
// star-void's bite scale with it (each still takes the same seconds from full), and so does nothing else.
export const mechPlateMax = (save) => Math.max(MECH.plate, Math.round((Number(save?.maxHp) || 0) * MECH.plateShare));
const plateScale = (save) => mechPlateMax(save) / MECH.plate;
// The plating gauge (renderer.ts): the share of the plating left, and while it is being re-forged the share of the delay done.
export const mechPlateShown = (save) => { const m = save?.mech; return m ? Math.max(0, Math.min(1, (Number(m.plate) || 0) / mechPlateMax(save))) : 0; };
export const mechReforgeShown = (save) => { const m = save?.mech, left = Number(m?.replateIn) || 0; return left > 0 ? Math.max(0, Math.min(1, 1 - left / MECH_POWER.replateDelay)) : 0; };
// Empowered mode and iron plating (release 383; Tim, 2026-10-24: "you can just autocraft with cinder iron... you'll just stay in
// the robot suit until your cinder iron... runs out, or until you toggle... off... when you're in the robot suit, there's
// like empowered mode... it burns more cinder iron... you get like a damage boost and a defense boost... and maybe like a
// longer flight time"). The frame's button cycles stowed → robot → empowered → stowed. Empowered burns `burn` cinder iron
// every `every` s (the first on switching it on) for `damage` more damage on every blow, magic shot and spell, `guard` more taken
// off each hit, and `boost`× the thrust; with no iron left it drops back to the plain robot. In either mode, plating that
// gives out is re-forged at once from `replate` cinder iron, so the robot stays up; with none, it folds away as before.
// State: save.mech.empowered, save.mech.burnIn (additive).
export const MECH_POWER = { burn: 1, every: 20, damage: .25, guard: .15, boost: 2, replate: 3, replateDelay: 20 }; // release 391 (Tim: "when the plating breaks... three cinder iron"): replate was 1; 599: re-forging takes `replateDelay` seconds
// What the robot says when its plating gives out and comes back (game.ts). Re-forging leaves the robot (or the suit) up, so the
// words say so: Tim read the old "The plating gives out" every 20 s as the suit switching itself off (2026-12-11).
export const MECH_NOTES = {
  stripped: (suit) => `The plating breaks, but the ${suit ? "power suit" : "robot"} stays on: it re-forges from ${MECH_POWER.replate} cinder iron in ${MECH_POWER.replateDelay}s, and until then blows reach you.`,
  broke: () => `The robot's plating gives out and, with no cinder iron to re-forge it, the robot folds away. It can be called again in ${MECH.rebuild}s.`,
  replated: "The robot's plating is re-forged and whole again.",
  spent: "Out of cinder iron: the power suit drops back to the plain robot.",
  // A star-void destroys the frame (voidTick) and the Wayfarer in the same frame; the respawn line used to cover this, so the robot
  // simply seemed gone (QA soak, 2026-12-11). Said again when the Wayfarer wakes (game.ts voidTorn).
  torn: "The star-void tore the robot apart: its frame is gone, and the robot button forges a new one from a submersible frame.",
  // The suit's own changes keep the message line (Tim, 2026-12-11: "there was no message. When the suit went off, it just
  // disappeared"). Every change already wrote a note, but `game.message` is one line that the next note replaces: in replays of his
  // journey 8 of 89 suit changes were overwritten in the same frame (a kill's "Recovered 1 mark", a spell), and a folding robot's
  // note lasted 0.9 s on average. game.ts mechNoteTick now holds the note that came with a change for `hold` seconds, in front
  // of anything said meanwhile, and a change with no note of its own gets one of these (`mechChangeNote`).
  hold: 4,
  up: "The robot unfolds around you.",
  suitOn: "The power suit is on.",
  suitOff: "The power suit drops back to the plain robot.",
  stowed: "The robot folds away: the power suit is off.",
  docked: "The drone docks into its frame.",
  drone: "The drone lifts off beside you.",
  gone: "The robot's frame is gone: the robot button forges a new one from a submersible frame.",
};
// A small number for the suit's state (built, up, empowered, drone), so a change between frames is seen without allocating.
export const mechCode = (save) => { const m = save?.mech; return m ? (m.built === true ? 1 : 0) + (m.active === true ? 2 : 0) + (m.empowered === true ? 4 : 0) + (m.mode === "drone" ? 8 : 0) : 0; };
// The words that say a message is already about the suit (its own note came with the change).
export const MECH_NOTE_WORDS = /robot|power suit|power armor|drone|frame/i;
// The note for a change from code `was` to code `now` (mechCode) that came without one.
export function mechChangeNote(was, now) {
  const N = MECH_NOTES, drone = (now & 8) !== 0;
  if ((was & 1) && !(now & 1)) return N.gone;
  if ((was & 2) && !(now & 2)) return (was & 8) ? N.docked : N.stowed;
  if (!(was & 2) && (now & 2)) return drone ? N.drone : (now & 4) ? N.suitOn : N.up;
  if ((was & 4) && !(now & 4)) return N.suitOff;
  if (!(was & 4) && (now & 4)) return N.suitOn;
  return null;
}
// Wading through lava in the robot (release 475; Tim: "when I have power armor I can walk through the lava... the power armor
// doesn't take damage, but I take damage... I overheat... I can still die from walking in the lava, so there's still
// consequence"). While the robot is up (either mode), lava no longer swallows the Wayfarer: they walk on through it, and the
// heat takes `heat` of their maximum health every second, past the plating and every guard. Boosting over it costs nothing.
export const MECH_LAVA = { heat: .1 };
// The robot in water (release 507; Tim: "when I go into the water, I lose stamina, and I can't go between tiles... make sure
// that the submersible suit works very well"). The robot is the submersible frame walking: while it is up (either mode) it
// wades rivers, flooded halls and the sea, with or without the Tidemantle, at `speed`× the walking pace, costs no stamina,
// takes no bite from dungeon water, and crosses a section's edge anywhere the water runs on (like a skiff).
export const MECH_WATER = { speed: .9 };
// The robot in the Far Sleep's star-voids (release 509; Tim: "when you go through them, you should take damage as well
// similar to the lava, and you should die. If you stay in them for too long... it'll destroy your suit... beyond the corridor
// you don't have the necessary power or... permissions... to actually exist there. The suit gives you some protection from
// the... yawning void, but it's very little protection"). Only the robot can step into a star-void. There it loses `plate`
// plating a second (never re-forged from iron there) and the Wayfarer `heat` of their maximum health a second, past every
// guard. When the plating runs out in the void the robot is destroyed (a new frame must be forged) and the Wayfarer is lost.
export const MECH_VOID = { plate: 15, heat: .06 };
// One frame in a star-void. Returns { gone, torn }: gone when the robot is destroyed.
export function voidTick(save, dt) {
  const m = save.mech; if (!m?.active) return { gone: true, torn: false };
  m.plate = Math.max(0, (Number(m.plate) || 0) - MECH_VOID.plate * plateScale(save) * dt); // mechPlateMax: the same seconds from full
  if (m.plate > 0) return { gone: false, torn: false };
  m.active = false; m.built = false; m.plate = mechPlateMax(save); delete m.empowered; delete m.burnIn; return { gone: true, torn: true };
}
const ironOf = (save) => Math.max(0, Number(save?.materials?.cinderIron) || 0);
export const mechEmpowered = (save) => save?.mech?.active === true && save.mech.empowered === true && save.mech.mode !== "drone";
// Switches empowered mode on (spending the first iron) or off. Returns { ok, message }.
export function setEmpowered(save, on) {
  const m = save.mech && typeof save.mech === "object" ? save.mech : ensureMech(save); // keeps the caller's reference
  if (!on) { delete m.empowered; delete m.burnIn; m.fuel = Math.min(m.fuel, fuelMax(m.mode)); return { ok: true, message: "The robot settles back to its plain stride." }; }
  if (ironOf(save) < MECH_POWER.burn) return { ok: false, message: `Empowered mode burns cinder iron (${MECH_POWER.burn} every ${MECH_POWER.every}s); you carry none.` };
  save.materials.cinderIron -= MECH_POWER.burn; m.empowered = true; m.burnIn = MECH_POWER.every;
  return { ok: true, message: `Empowered: the robot burns cinder iron (${MECH_POWER.burn} every ${MECH_POWER.every}s) for harder blows, thicker plating and longer flight.` };
}
export function ensureMech(save) {
  const m = save.mech && typeof save.mech === "object" ? save.mech : {}, mode = m.mode === "drone" ? "drone" : "robot", max = fuelMax(mode);
  save.mech = { built: m.built === true, active: m.built === true && m.active === true, plate: Math.max(0, Math.min(mechPlateMax(save), Number.isFinite(Number(m.plate)) ? Number(m.plate) : mechPlateMax(save))),
    fuel: Math.max(0, Math.min(max, Number.isFinite(Number(m.fuel)) ? Number(m.fuel) : max)), cooldown: Math.max(0, Number(m.cooldown) || 0),
    ...(m.mode !== undefined ? { mode, healCd: Math.max(0, Number(m.healCd) || 0), rocketCd: Math.max(0, Number(m.rocketCd) || 0) } : {}),
    ...(m.empowered === true && m.built === true && m.active === true && mode === "robot" ? { empowered: true, burnIn: Math.max(0, Math.min(MECH_POWER.every, Number(m.burnIn) || 0)) } : {}),
    ...(m.built === true && m.active === true && Number(m.replateIn) > 0 ? { replateIn: Math.min(MECH_POWER.replateDelay, Number(m.replateIn)) } : {}) }; // release 599
  if (save.mech.empowered) save.mech.fuel = Math.min(fuelMax(mode, true), Math.max(0, Number.isFinite(Number(m.fuel)) ? Number(m.fuel) : max));
  return save.mech;
}
// The drone (release 321; Tim: "whenever you have unlocked the... fourth or fifth gate, you can get a drone... it can attack for
// you... heal you on command... or... automatically... if you hold jump, it'll... grab you and you can... fly around... you can
// choose this version or the submersible version to deploy, and it can have like homing rockets"). From droneGate the frame
// can be set (Pack → Supplies) to call up the drone instead of the robot. While it flies beside the Wayfarer it fires a homing
// rocket at the nearest creature within `range` every `rocketEvery` s; it heals `heal` of their health when they press the
// frame's button while hurt, or by itself below `autoHealBelow`, then rests `healCooldown` s; held Jump in the air lets it
// carry them for up to `carry` s (refilled at `carryRecharge`/s on the ground). It takes no hits. State on save.mech:
// mode ("robot" | "drone"), healCd, rocketCd (additive).
export const DRONE = { range: 8, rocketEvery: 1.6, rocketDamage: 10, rocketSpeed: 7.5, rocketLife: 1.8, rocketTurn: 7, heal: .3, healCooldown: 30, autoHealBelow: .3, carry: 3, carryRecharge: 1 };
// Release 647 (Tim, 2026-11-01: "you jump, and then you hit the jump button again, and you hold it... you boost all the way up to...
// 5... you'd have to feather it... fuel... if it drops you... you're gonna die... vertical traversal on the trees... don't need to
// change anything about how the drone works in the dungeon"): on the overworld the drone is a booster. Jump, then press Jump again
// in the air: while Jump is held its thrust (`thrust` levels/s², against `gravity`) lifts the Wayfarer, climbing at most `rise`
// levels a second and no higher than `max` levels above where the jump began (holding at the top hovers there, and the Wayfarer can
// move across), burning `burn` of its carry a second. Let go and they fall, gathering speed. A landing hurts by its speed, as a
// fall from the height that speed is worth (v²/2g): feathered down it is gentle; dropped from the top, or by a booster run dry,
// it is a fall of four levels or more, and death.
// New interior heightfields share roof dimensions with Close View. Heights are
// rendered tile units; the drone's position and velocity remain elevation levels.
export const INTERIOR_TRAVERSAL = Object.freeze({ ceiling: 2.4, hallMin: 6, hallMax: 14, bodyClearance: 1.35, archClearance: 1.65, ceilingPad: .13, maxLevel: 5 });
export function interiorCeilingHeight(map) {
  const H = INTERIOR_TRAVERSAL;
  return map?.hall?.tall && Number.isFinite(map.hall.ceilingHeight) ? Math.max(H.hallMin, Math.min(H.hallMax, map.hall.ceilingHeight)) : H.ceiling;
}
// The same one-cell passage test used to build Close View's arch mesh. Return its
// orientation so rendering and traversal can share the predicate without GPU imports.
export function interiorArchAt(map, x, y) {
  const tiles = map?.tiles, w = Math.max(1, Number(map?.width) || 32);
  if (!tiles?.length || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const h = Math.max(1, Number(map.height) || Math.floor(tiles.length / w));
  x = Math.floor(x); y = Math.floor(y);
  const solid = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return true;
    const t = tiles[ty * w + tx];
    return !!t && t.blocked === true && !t.chasm && !t.doorway && !/water|ocean|shallow|lava|river|canyon|abyss|chasm|void|pit|sky|star|cloud/i.test(String(t.kind || ""));
  };
  if (solid(x, y)) return null;
  const t = tiles[y * w + x];
  if (!t) return null;
  const kind = String(t.kind || "");
  // Match closeViewHazardCode: bridges and open hazards never receive an arch.
  const hazard = t.bridge || t.hallVoid || (t.chasm
    ? !(t.blocked && !/void|chasm|abyss|canyon/i.test(kind))
    : t.hole || (!t.blocked && /hole|pit|abyss|void/i.test(kind)) || /lava|magma/i.test(kind));
  if (hazard) return null;
  const roomy = (tx, ty, eastWest) => eastWest
    ? !solid(tx - 1, ty) || !solid(tx + 1, ty)
    : !solid(tx, ty - 1) || !solid(tx, ty + 1);
  const northSouth = solid(x - 1, y) && solid(x + 1, y) && !solid(x, y - 1) && !solid(x, y + 1)
    && roomy(x, y - 1, true) && roomy(x, y + 1, true);
  if (northSouth) return "ns";
  const eastWest = solid(x, y - 1) && solid(x, y + 1) && !solid(x - 1, y) && !solid(x + 1, y)
    && roomy(x - 1, y, false) && roomy(x + 1, y, false);
  return eastWest ? "ew" : null;
}
// Additive schema-14 runtime field. Unknown fields survive; old outdoor lifts have
// no identity fields and retain their existing numeric conversion behavior.
export function ensureDroneLiftRuntime(save) {
  const runtime = save?.session?.playerRuntime;
  if (!runtime) return save;
  const q = runtime.droneLift;
  if (q == null) { runtime.droneLift = null; return save; }
  if (typeof q !== "object" || Array.isArray(q) || !["base", "z", "vz"].every(k => Number.isFinite(Number(q[k])))) {
    runtime.droneLift = null;
    return save;
  }
  if (q.area === "dungeon" && (!["base", "z", "vz"].every(k => Number.isFinite(q[k])) || typeof q.areaId !== "string" || !q.areaId || typeof q.levelId !== "string")) {
    runtime.droneLift = null;
    return save;
  }
  runtime.droneLift = { ...q, base: Number(q.base), z: Number(q.z), vz: Number(q.vz) };
  return save;
}
// `roofed` / `roofHeadroom` (2026-11-12, with roof decks): inside a shack, hut or district house (world.ts structureOccupancy) the
// booster will not start ("roofed" says why); a lift carried in through a doorway rises no more than `roofHeadroom` of a level over
// the floor there, under the walls' reach, so it can neither pass through the roof nor out over the walls (game.ts droneRoofCap).
export const DRONE_LIFT = { levels: true /* game.levelsLift: the lift flies in every crossing whose ground has height levels, a Grove Ascent either way (Tim, 2026-12-28) */, thrust: 30, rise: 4, max: 5, gravity: 14, burn: 1, roofHeadroom: .75, catchClimb: 2 /* game.droneCatchFall: a caught fall may climb this many levels over the catch (Tim, 2026-12-22) */, holdCatch: true /* Jump held into a fall arrests it */, safeDescent: 1.5 /* levels a second: a caught lift let go is lowered at most this fast while fuel lasts (touchdown v²/2g = 0.08 of a level: free) */, descentBurn: .5 /* fuel a second while lowering */, roofed: "A roof is over you: the drone needs open sky to lift you.", engage: "The drone grips your shoulders and its booster roars. Hold Jump to climb, feather it to hold, let go to fall.", empty: "The booster sputters out of lift!", none: "The drone has no lift left: land and let it recharge." };
// The drone fizzle (Tim, 2026-11-04: "If you try to fly the drone across some area of the Pentagon that would break the whole map, the
// drone just isn't able to fly there. You can start flying there, but your drone will explode or fizzle out, noticeably, so you
// know: something is wrong with the Corridor here; the rules are different here. Then you fall and die. The drone works wherever
// else you want."): the airspace of the closed blocks a structure's route runs through. A booster lift whose footprint crosses into
// one of these tiles fizzles (game.ts droneFizzle): sparks and a burst on the drone, the zone's message, the drone stowed and the
// lift ended, so the ordinary fall rule settles the landing (landscape.ts fallDamage: 1 level 0, 2 levels 15%, 3 levels 40% of
// maximum health, 4 or more fatal). `zones` are tried in order, each matching on tile fields (true: the field is set; a string:
// equal to it). A tile with an `allow` flag set is never a zone (for ledges, balconies and the like that a later layout makes
// flyable); a tile whose `optIn` field names a zone id is in that zone whatever else it is (for roofs a later layout makes walkable
// but that must not be flown over). Ordinary great-building, compound and labyrinth roofs and the castle keep's roof are open
// ground, not blocked, and are never zones; courts are open air too (the drone may lift you down into one from the keep's roof).
// The glider and a Great Castle (Tim, 2026-11-05: the glider cannot fly over a castle's wings; it is blocked like the drone is): a
// glide is held off the `castle` zone's airspace at any height, as it is held off a wall taller than it (game.ts glideStep), with
// its `glide` message once a glide; it sinks on beside the wall and comes down short of it (off the keep's top, into its court).
// The Pentagon is stricter for the glider: see GLIDER_FORBIDDEN.
export const DRONE_FIZZLE = {
  allow: ["droneOk"], optIn: "droneZone",
  zones: [
    { id: "pentagon", match: { pentagon: true, blocked: true }, message: "The drone's lift fizzles out over the Pentagon's walls. The Corridor's rules are different here." },
    { id: "castle", match: { kind: "castleWall", landscape: "castle", greatBuilding: true, blocked: true }, message: "The drone's lift fizzles out over the Great Castle. The Corridor's rules are different here.", glide: "The air over the Great Castle's walls will not carry the glider; it turns you away. The Corridor's rules are different here." },
    // Tower seals (great-buildings.ts TOWER_SEAL; Tim, 2026-11-06: no hopping onto the central tower with the drone): a sealed
    // tower's top, and the ledges of its climb, laid only on new ground (`towerAir`). Walking and climbing them is unaffected.
    { id: "tower", match: { towerAir: true }, message: "The drone's lift fizzles out beside the sealed tower. The Corridor's rules are different here.", glide: "The air round the sealed tower will not carry the glider; it turns you away. The Corridor's rules are different here." },
  ],
  burst: 1.2, // seconds the sparks and the burst show
  sparks: 14,
};
// The glider over a Pentagon (Tim, 2026-11-05: "You should die if you're on a glider and you try to go over the Pentagon. You can't
// glide onto its roof or anything like that. You should just die, and then you'll just know not to do that."): a glide, open or
// folded, whose footprint reaches any tile the Pentagon laid (`field`: its walls, roof, parapet, courts, balconies and outer stair;
// placePentagonSection names the part in `tile.pentagon`) ends in death (game.ts glideForbidden): the message, a journal line
// once, and the ordinary death. So the glider cannot be used over a Pentagon at all, a glide begun off its roof included.
export const GLIDER_FORBIDDEN = { field: "pentagon", journal: "glider-pentagon", message: "Over the Pentagon the glider's leaves wither in the air, and you fall. The Corridor's rules are different here." };
// Does the Wayfarer's footprint at (x, y) reach a tile the glider may not cross? Pure; no allocation.
export function gliderForbiddenAt(map, width, x, y) {
  const tiles = map?.tiles; if (!tiles || !(width > 0)) return false;
  const height = tiles.length / width, x0 = Math.floor(x + .24), x1 = Math.floor(x + .76 - 1e-6), y0 = Math.floor(y + .5), y1 = Math.floor(y + .88 - 1e-6);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue; if (tiles[ty * width + tx]?.[GLIDER_FORBIDDEN.field]) return true; }
  return false;
}
// The glider and the great trees (Tim, 2026-11-05).
// `home`: "if you jump from the top of the tree and haven't touched the ground yet, and you die — going over a Pentagon, or going
// over deep water — you just spawn back at the top of the tree, and you think about your decisions." A glide (open or folded) that
// began at the crown's height (the launch at least `home.crownWithin` levels under `map.canopy.top`) remembers that tree
// (game.ts `glideHome`: section and crown spot); any death before the Wayfarer first stands on something wakes them on that crown.
// A glide begun lower on the tree (off a branch) is an ordinary glide.
// Decision 13 (Tim, 2026-11-05: "you wake on the crown only if you actually reached it"): with `reached`, the height is not enough:
// the last ground the Wayfarer stood on before the glide must be that crown itself (game.ts `crownFoot`). Standing there counts
// however you came (climbing, a sky gate's drop, a drone that set you down on it); a drone lift that only rises past the crown never
// does (and it cannot open the glider in any case: its end is a fall). A grove's lesser crown is not the great crown (no Crown Rest).
// Decision 14 (Tim, 2026-11-05): with `setsRest`, waking on the crown makes that crown's Crown Rest the active rest point, as if it
// had been touched (game.ts `takeCrownRest`, the path touchCrownRest uses); `rest` is added to the wake message.
// `window`: "when you're by the great tree, north takes you up to different levels [on screen]... you can technically glide up to
// the top of the tree by holding north... there's a window around the tree where you can't travel north while gliding." While a
// glide's middle is inside the tree's window (the laid tree's `canopy.box`, `margin` tiles wider on every side, and reaching north
// over the rows the tree is drawn up: the tallest top × `drawn` tiles a level), the stick and the glide's own way cannot carry it
// north; east, west and south are untouched. Not while the glide is held skimming over something it cannot land on (`skimFree`),
// so it can never be pinned in the air. Walking, climbing, hops and the drone's booster never read it.
export const TREE_GLIDE = {
  home: { crownWithin: 0, reached: true, setsRest: true, wake: "you wake on the crown of the great tree you leapt from, to think about your decisions", rest: " The Crown Rest holds you now: you will wake here if you fall again." },
  window: { on: true, margin: 2, drawn: .68 /* landscape.ts LIFT_PER_LEVEL × CANOPY_LIFT (a test keeps them equal) */, skimFree: true },
};
// The tallest top a section's great tree (or grove) reaches. Pure.
export function canopyTop(canopy) {
  let top = Number(canopy?.top) || 0; const trees = canopy?.trees; if (Array.isArray(trees)) for (let i = 0; i < trees.length; i++) top = Math.max(top, Number(trees[i]?.top) || 0);
  return top;
}
// Is a glide at (x, y) (the Wayfarer's position; its footprint's middle is tested) inside the section's great-tree window? Pure; no allocation.
export function treeGlideWindowAt(map, x, y) {
  const W = TREE_GLIDE.window, c = map?.canopy, b = c?.box; if (!W.on || !b || !Number.isFinite(b.x) || !Number.isFinite(b.y) || !(b.n > 0)) return false;
  const cx = x + .5, cy = y + .69, north = Math.ceil(canopyTop(c) * W.drawn);
  return cx >= b.x - W.margin && cx <= b.x + b.n + W.margin && cy >= b.y - north - W.margin && cy <= b.y + b.n + W.margin;
}
const zoneById = (id) => DRONE_FIZZLE.zones.find((z) => z.id === id) || null;
// The zone a single tile belongs to, or null.
export function droneZoneOf(tile) {
  if (!tile) return null;
  if (DRONE_FIZZLE.allow.some((k) => tile[k])) return null;
  const opt = tile[DRONE_FIZZLE.optIn]; if (typeof opt === "string" && zoneById(opt)) return zoneById(opt);
  return DRONE_FIZZLE.zones.find((z) => Object.entries(z.match).every(([k, v]) => v === true ? !!tile[k] : tile[k] === v)) || null;
}
// The zone the Wayfarer's footprint at (x, y) reaches into (the same box footprintOpen tests), or null. Pure; no allocation.
export function droneForbiddenAt(map, width, x, y) {
  const tiles = map?.tiles; if (!tiles || !(width > 0)) return null;
  const height = tiles.length / width, x0 = Math.floor(x + .24), x1 = Math.floor(x + .76 - 1e-6), y0 = Math.floor(y + .5), y1 = Math.floor(y + .88 - 1e-6);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue; const z = droneZoneOf(tiles[ty * width + tx]); if (z) return z; }
  return null;
}
export function fuelMax(mode, empowered = false) { return mode === "drone" ? DRONE.carry : MECH.boost * (empowered ? MECH_POWER.boost : 1); }
export function setMechMode(save, mode) {
  const m = ensureMech(save), next = mode === "drone" ? "drone" : "robot";
  if (next === "drone" && !droneGate(save).ok) return { ok: false, message: droneGate(save).why };
  m.mode = next; m.healCd ??= 0; m.rocketCd ??= 0; m.active = false; delete m.empowered; delete m.burnIn; m.fuel = Math.min(m.fuel, fuelMax(next));
  return { ok: true, message: next === "drone" ? "The frame will call up the drone." : "The frame will call up the robot." };
}
// One button for the whole frame (Tim, 2026-12-23: "I should cycle through: robot, power suit, drone, unequipped… robot, power
// suit, drone, unequipped"). A slot set to Robot (spell-slots.ts SLOT_TOOLS) goes round `order` ashore (game.ts cycleFrame):
// each press moves to the next form after the one out now, skipping a form that cannot come out (the suit with no cinder iron
// to burn, the drone before its Gate, the robot before its own Gate, on a roof or while its plating knits) and saying why; "off"
// always answers. From "off" the next is the robot. The state is save.mech itself (frameState: active, empowered, mode), so it
// survives a pause or a reload with nothing new saved. `tags` are what the button shows (main.ts). At sea the button keeps its
// own round (robot, power armor, folded into the skiff: game.ts toggleSeaPower); a slot set to Drone still calls the drone alone.
export const FRAME_CYCLE = Object.freeze({
  order: Object.freeze(["robot", "suit", "drone", "off"]),
  tags: Object.freeze({ robot: "ROBOT", suit: "SUIT", drone: "DRONE", off: "OFF" }),
  names: Object.freeze({ robot: "robot", suit: "power suit", drone: "drone", off: "unequipped" }),
});
export const frameState = (save) => { const m = save?.mech; if (!m || m.active !== true || m.built !== true) return "off"; return m.mode === "drone" ? "drone" : m.empowered === true ? "suit" : "robot"; };
// The forms to try, in turn, after `state`: the rest of the round up to and including "off" (from "off": robot, suit, drone).
export function frameCycleAfter(state) {
  const O = FRAME_CYCLE.order, i = O.indexOf(state), out = [];
  for (let k = 1; k <= O.length; k++) { const s = O[(Math.max(0, i) + k) % O.length]; if (s === "off" && state === "off") break; out.push(s); if (s === "off") break; }
  return out;
}
// A blow of `loss` to the Wayfarer in the robot: returns what they keep; the plating takes the rest. Plating that gives out is
// re-forged from cinder iron when there is some (release 383: `replated`); otherwise the robot folds away (`broke`).
// Release 599 (Tim, 2026-10-30: the robot re-plated at once from a large stock of iron, so nothing could hurt him): re-forging
// takes `MECH_POWER.replateDelay` seconds (`replateIn`; the iron is spent when the plating gives out). Until it is done the
// robot stands bare: its guard still softens a blow, but no plating takes any of it. The plating returns in tickMech.
export function mechAbsorb(save, loss) {
  const m = ensureMech(save); if (!m.active || !(loss > 0)) return { kept: loss, broke: false };
  let kept = loss * (1 - MECH.guard - (m.empowered ? MECH_POWER.guard : 0));
  if (m.replateIn > 0) return { kept, broke: false, bare: true };
  const take = Math.min(m.plate, kept); m.plate -= take; kept -= take;
  if (m.plate <= 0) {
    if (ironOf(save) >= MECH_POWER.replate) { save.materials.cinderIron -= MECH_POWER.replate; m.plate = 0; m.replateIn = MECH_POWER.replateDelay; return { kept, broke: false, stripped: true }; }
    m.plate = 0; m.active = false; delete m.empowered; delete m.burnIn; m.cooldown = MECH.rebuild; return { kept, broke: true };
  }
  return { kept, broke: false };
}
// Returns "spent" on the frame empowered mode runs out of iron (it drops back to the plain robot).
export function tickMech(save, dt, grounded) {
  const m = save.mech; if (!m || !m.built || !(dt > 0)) return;
  let out;
  if (m.empowered && m.active) { m.burnIn = (Number(m.burnIn) || 0) - dt; if (m.burnIn <= 0) { if (ironOf(save) >= MECH_POWER.burn) { save.materials.cinderIron -= MECH_POWER.burn; m.burnIn += MECH_POWER.every; } else { delete m.empowered; delete m.burnIn; m.fuel = Math.min(m.fuel, fuelMax(m.mode)); out = "spent"; } } }
  m.cooldown = Math.max(0, (m.cooldown || 0) - dt);
  if (m.replateIn > 0 && m.active) { m.replateIn -= dt; if (m.replateIn <= 0) { delete m.replateIn; m.plate = mechPlateMax(save); out ||= "replated"; } } else if (!m.active) delete m.replateIn; // release 599
  if (!m.active) m.plate = Math.min(mechPlateMax(save), m.plate + MECH.plateRegen * plateScale(save) * dt);
  if (m.mode === "drone") { m.healCd = Math.max(0, (m.healCd || 0) - dt); m.rocketCd = Math.max(0, (m.rocketCd || 0) - dt); }
  if (grounded) m.fuel = Math.min(fuelMax(m.mode, m.empowered === true), m.fuel + (m.mode === "drone" ? DRONE.carryRecharge : MECH.boostRecharge) * dt);
  return out;
}
