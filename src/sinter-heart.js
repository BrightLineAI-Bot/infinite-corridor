// Sinter's heart (docs/machine-homeworld-story.md Act II, the story goals inside; Machine Homeworld phase 3b). Pure data: the Gallery of
// Kept Faces in the Kept Streets, the Assayer and the Mitre Seal in the Assay, the Great Kiln's heat and sentinels, the bridge to the
// White Mitre's foot, the rooftop kestrels, and the words for them. The ground is sinter.js?v=r1250-ac5597a0914d's (halls, the Kiln, the bridge); the run
// time sinter-heart-run.js?v=r1250-ac5597a0914d's; the Assayer's moves monster-pack.js?v=r1250-ac5597a0914d's (it reads `SINTER_HEART.assayer`).
//
// The goals come one at a time: find Amos's face in the Gallery (a Saggar child in the Glaze Market knows the way), then the Assayer
// stands in its hall and holds the Seal; with the Seal the Kiln Door opens, and the bridge runs over the heat to the Mitre's foot. The
// Mitre itself, its generals and the Crown are the next phase; Sinter becomes a hometown only after the Queen's fall (Act IV).
export const SINTER_HEART = {
  // The Gallery: masks along its wall (`masks`); Amos's one, blank and warm, stands `amos` of the way along it (by the seed).
  gallery: { masks: 16, amos: [.2, .8] },
  // The Assayer (monster-pack.ts assayer): its share of the region's health. Two scale-pans (`pans`, hall tiles), each `pan` tiles round.
  // The Weighing brings down the heavier pan: on it, a blow (`hurt`: the Assayer's own share when it stands on it) and the floor tilts
  // toward it for the move's active time, `pull` tiles a second within `reach`. Weight: each weight `weight`, the Assayer `self`; the
  // Wayfarer none. Its Counterweight sets a weight on the pan nearer the Wayfarer, at most `cap` on the pans; a weight is tipped off by
  // hand. The hall's points when it is a fresh hall (sinter.ts SINTER.halls.assay); elsewhere the nearest open ground to them.
  assayer: { hp: 1.6, pans: [{ x: 10, y: 16 }, { x: 21, y: 16 }], at: { x: 16, y: 11 }, seal: { x: 16, y: 21 }, pan: 2.2, hurt: .12, pull: 2.4, reach: 15, weight: 1, self: 2, cap: 3 },
  // Porcelain kestrels on the roofs: `per` district at most (never more than 8 actors a section with the patrols and posts), `apart` tiles
  // between them and from a way's landing; they see only a Wayfarer on their own roof (`roof`), with short cones; each turns its head
  // through `sweep.arc` degrees every 1 / `sweep.rate` seconds, by play-seconds (so a resume keeps its look).
  kestrels: { kind: "sinterKestrel", per: { gate: 2, throwing: 1, market: 1, kept: 2, blank: 1, assay: 1 }, apart: 8, watch: { near: 1.2, sight: 4.5, cone: 36, roof: true }, sweep: { arc: 70, rate: .35 } },
  // The Great Kiln: its sentinels (the city's lamplighters, standing) watch and turn; its heat lanes flare in a `period`-second cycle,
  // glowing `warn` seconds first, then burning `burn` seconds (a blow of `hurt` of the Wayfarer's health, once a flare, on the ground
  // only: the bridge is above it). `foot`: how near the Mitre's foot the bridge counts as crossed.
  kiln: { watch: { near: 2, sight: 7, cone: 34 }, sweep: { arc: 80, rate: .25 }, heat: { period: 5, warn: 1.2, burn: .9, hurt: .12 }, foot: 1.6, lift: .34 }, // lift: one level's drawn height (landscape.ts LIFT_PER_LEVEL), for the Mitre's foot on the bridge's top
  text: {
    galleryLook: "A long white wall of faces, row on row, each one a mask fired from someone taken: a carter, a girl with a gap in her teeth, an old man frowning at something out of sight. Nobody here was asked.",
    amosLook: "One mask in the row has no face at all. It is smooth and blank, and when you put your hand to it, it is warm. Whoever it was kept for is not finished.",
    amosAgain: "The blank mask, still warm under your hand.",
    face: "Amos is not finished. The firing book that says what is to be done with him is kept in the Mitre.",
    childTalk: "A small face in the dark under a stall, smeared with glaze. \"You're from Dorcas. The Gallery's in the Kept Streets, where the low roofs are. Go along the wall. Don't let the lamps see you.\"",
    childAfter: "The child under the stall has gone. A chalk mark on the plate points toward the old quarter.",
    childGone: "Nobody under the stall now. Only a smear of glaze.",
    assayHall: "A hall of white floor, scrubbed clean. Two great scale-pans stand on it, empty, and a ledger lies open between them.",
    arrive: "Something tall unfolds beside the ledger, a beam across its shoulders and a pan hanging from each end. \"Everything is weighed before it is fired,\" it says. \"You weigh nothing. I find that hard to write down.\"",
    down: "The Assayer folds over its beam and the pans swing still. On the ledger lies a seal of red clay, pressed with a mitre.",
    sealTake: "The Mitre Seal: red clay, still soft at the edges, pressed with the shape of a tall white tower. The Kiln Door will know it.",
    sealHeld: "The seal lies under the Assayer's hand. Not while it stands.",
    sealTaken: "The ledger is open at an empty page.",
    weightLook: "A porcelain weight on the pan, heavy as a sleeper.",
    weightTip: "You heave the weight over the pan's rim and it rolls away across the floor.",
    panLook: "A scale-pan as wide as a cart, white, with a red rim.",
    doorShut: "A door in the wall toward the Great Kiln, white and seamless, with a hollow in it the shape of a seal.",
    doorOpen: "The seal fits the hollow. The door swings in on heat, and you go through into the Great Kiln.",
    kilnIn: "The Great Kiln: clinker underfoot, and heat standing in lanes across it. Somewhere ahead the bridge goes up toward the Mitre.",
    kilnOut: "Back out through the Kiln Door, into the cooler streets.",
    sealedMitre: "The White Mitre goes up out of the heat, smooth and white. There is no door at its foot and no stair on the outside.",
    footLook: "The White Mitre's foot. Its white wall goes up past seeing. It never needed anyone to come up.",
    bridge: "You come off the top of the bridge onto the Mitre's foot. The heat is below you now, and the white wall goes up and up.",
    cracked: "The Likeness cracks across and falls away in pieces.",
    reformed: "The Likeness closes over you again, white and smooth.",
    kilnSeen: "A sentinel's lamp turns and stops on you.",
    dorcasFace: "Dorcas is quiet for a while. \"Blank. Then he's not done with. Then there's still something to have back.\"",
    wickSeal: "Wick turns the seal over in his good hand and gives it back quickly. \"That's the Mitre's. Don't let it see you carrying it.\"",
    dorcasBridge: "\"You stood at the foot of it.\" Dorcas wipes her hands. \"Nobody from here ever has. Not on their own feet.\"",
    record: { face: "The Gallery of Kept Faces", seal: "The Mitre Seal", bridge: "The Bridge" },
  },
  names: { gallery: "The Gallery of Kept Faces", amos: "A blank mask", child: "A Saggar child", assayer: "The Assayer", pan: "A scale-pan", weight: "A weight", seal: "The Mitre Seal", door: "The Kiln Door", out: "The Kiln Door", foot: "The White Mitre's foot", kiln: "The Great Kiln", assay: "The Assay", mitre: "The White Mitre", kestrel: "A porcelain kestrel" },
};
export const HEART_IDS = { gallery: "sinter:gallery", amos: "sinter:amos", child: "sinter:child", assayer: "sinter:assayer", pan: (i) => `sinter:pan:${i}`, weight: (p, i) => `sinter:weight:${p}:${i}`, seal: "sinter:seal", door: "sinter:kiln-door", out: "sinter:kiln-out", foot: "sinter:foot", kestrel: (i) => `sinter:kestrel:${i}`, sentinel: (i) => `sinter:sentinel:${i}` };
// A pan's weight: the weights on it, and the Assayer when it stands on it (the Wayfarer weighs nothing). Pure.
export function panWeights(pans, weights, assayer, A = SINTER_HEART.assayer) {
  return pans.map((p, i) => (Number(weights?.[i]) || 0) * A.weight + (assayer && Math.hypot(assayer.x - p.x, assayer.y - p.y) <= A.pan ? A.self : 0));
}
// The pan the Weighing brings down: the heavier; level, the one it did not bring down last (`last`). Pure.
export function heavierPan(pans, weights, assayer, last = -1, A = SINTER_HEART.assayer) {
  const w = panWeights(pans, weights, assayer, A); if (w[0] > w[1]) return 0; if (w[1] > w[0]) return 1; return last === 0 ? 1 : 0;
}
// Where a heat lane stands in its cycle at play-second `now`: "warn", "burn" or null. Pure.
export function heatPhase(lane, now, H = SINTER_HEART.kiln.heat) {
  const t = (((Number(now) || 0) + (Number(lane?.phase) || 0)) % H.period + H.period) % H.period; return t < H.warn ? "warn" : t < H.warn + H.burn ? "burn" : null;
}
// The flare a heat lane is in at `now` (its count), for a blow once a flare. Pure.
export const heatFlare = (lane, now, H = SINTER_HEART.kiln.heat) => Math.floor(((Number(now) || 0) + (Number(lane?.phase) || 0)) / H.period);
// A standing watcher's heading at play-second `now`: swung through `arc` degrees round `base` radians. Pure.
export function sweepHeading(base, now, phase, sweep, out = { x: 1, y: 0 }) { const a = base + Math.sin((Number(now) || 0) * sweep.rate * Math.PI * 2 + (Number(phase) || 0)) * (sweep.arc * Math.PI / 360); out.x = Math.cos(a); out.y = Math.sin(a); return out; }
