// Canyon craters wait for the robot (Tim, 2026-11-30: "The canyons should only be available after you get the robot"). A crater's
// clods yield only to the robot's auger (canyon.ts, game.ts drillAhead), and the robot answers only from Infinite III with the
// second Gate unlocked (vehicle-gates.ts mechGate), so until then a crater is no place to be. Generation is untouched: a crater
// still stands wherever its section's pinned roll put it (canyon.ts canyonHere, `canyonVersion` on the Atlas), visible, but its
// mouth is sealed by hard clay until the robot is the Wayfarer's. A Wayfarer already inside one (a journey saved there) is never
// put out. Shale's quest for the golems' hearts (quests.ts "Five Hearts of Clay", `gate.robot`) is offered only from then too, a
// rumour leads to the nearest crater, and the Atlas marks the craters seen as craters. Divine Viscera won elsewhere is never gated.
//
// Pure, with no imports, so quests.ts (imported very early) and vehicle-gates.ts can both read it.

// The robot's gate (vehicle-gates.ts VEHICLE_GATES reads these): the Aperture band (Infinite III is tier 13) and the Gates opened.
export const ROBOT_GATE = Object.freeze({ tier: 13, gates: 2 });
const gatesOpened = (save) => Math.max(0, (Number(save?.farArray?.gate) || 1) - 1); // the Gate starts at tier 1; each climb opens one
// Whether the robot is the Wayfarer's: its gate met at Aperture tier `tier`, or a robot already built (kept for good, even if a
// later save would read the gate differently).
export function robotHeld(save, tier) {
  return save?.mech?.built === true || (Number(tier) >= ROBOT_GATE.tier && gatesOpened(save) >= ROBOT_GATE.gates);
}

export const CRATER_GATE = Object.freeze({
  // the rumour of the nearest crater (leads.ts RUMOURS.crater, world-leads.ts nearestCrater): searched this many sections round
  // the Wayfarer, told until `until` craters have been entered; its Atlas area is drawn at `difficulty` (leads.ts RUMOUR_ZONE)
  rumour: Object.freeze({ radius: 18, until: 1, difficulty: 2 }),
  name: "Sealed Crater",
  messages: Object.freeze({
    sealed: "A crater gapes here, where something fell from the sky, but its mouth is packed with clay too hard to break by hand or with a shovel. A drilling machine could: the robot's auger (Infinite III and the second Gate unlocked).",
    lore: "Something fell from the sky here and drove deep into the earth. The clay over the way down is hard as fired brick: only a drilling machine, the robot's auger, could break it.",
    opened: "The robot's auger could break this clay now: the crater is open to you.",
    rumour: (d, where) => `A crater ${where}, about ${d} section${d === 1 ? "" : "s"} off, they say, where something fell from the sky. The clay in it is too hard for hands; a machine with an auger could drill it.`,
  }),
});
