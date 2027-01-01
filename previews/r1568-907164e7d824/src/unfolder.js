// The Unfolder (Tim, 2026-12-26; the boss catalogue he approved): a floating, rotating solid of pale stone with gold seams that unfolds
// its faces into flat nets and stamps them onto the ground. A cube about `face` tiles a side, hovering two levels up, six hinged face
// plates; its shapes are the cube (closed), a net (flat: any of the cube's eleven nets, UNFOLDER_NETS, the cross the commonest), the
// strip (a line of six faces), the crown (four faces upright round the Wayfarer, the other two a lid over its core) and the theorem
// (its faces raised round its core, beams along their edges), each in more than one form (UNFOLDER_FORMS). Shut, its faces breathe a
// little apart along their seams, light leaking between them, and between moves it rearranges them and snaps back (UNFOLDER_MOTION).
// An original design: no borrowed names, art or levels.
//
// The twist: closed it is invulnerable (its golden seams sealed: the Mountain Turtle's Ice Shield rules, untargetable, and every
// blow it takes is scaled to nothing); every attack opens it, and unfolded its core takes `taken.open` times every blow. Melee into the
// closed cube bounces off and staggers the Wayfarer a moment (unfolder-hooks.ts unfolderBounce). At half health it becomes the
// Hypercube: an inner cube unfolds from it and counter-rotates; its Net Stamps come in pairs (two crosses 45 degrees apart) and its
// Edge Roll alternates between the two cubes (one actor that draws two: the inner cube has no health of its own).
//
// Where: the world-beast pool, ring `minDepth` out, Aperture tier UNFOLDER_APERTURE; picked as often as any other free beast, `lumen`
// times as often in the Lumen Wilds (landscape.ts region "alien"), and ONLY on ground never entered before (world-beasts.ts POOL_FRESH:
// a journey's explored sections roll exactly as they always did). It retreats home to the Lumen Wilds and folds itself away there.
//
// This module is data and pure helpers: its numbers (UNFOLDER), moves (UNFOLDER_ATTACKS, spread into monster-pack.ts ATTACK_MODULES
// for their names, text and tags), world-beast row (UNFOLDER_PROFILE), pool joining (UNFOLDER_POOL), first-kill spoils
// (UNFOLDER_SPOILS) and its Echo, Fold (FOLD, FOLD_ECHO). The runtime is unfolder-moves.ts, the game hooks unfolder-hooks.ts, the
// shared shape pose unfolder-rig.ts, the art unfolder-render.ts and close-view-beast-unfolder.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1568-907164e7d824";

export const UNFOLDER_KIND = "unfolder";
export const UNFOLDER_ID = "unfolder"; // its world-beast id (WORLD_BEASTS key) and its Echo's id
export const UNFOLDER_NAME = "The Unfolder";
export const isUnfolder = (e) => e?.kind === UNFOLDER_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.unfolder)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched). Its vitals are a world boss's (the Sun
// Titan's shares: beastProfileVitals, the regional ramp and Beast Torment as for every world beast); its blows the shared beast
// calibration times each move's `damage` (UNFOLDER_ATTACKS). It floats home over everything to the Lumen Wilds.
export const UNFOLDER_PROFILE = Object.freeze({
  kind: UNFOLDER_KIND, name: UNFOLDER_NAME, chance: 0, minDepth: 10, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 150, hpPerLevel: 66, damageShare: .24, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 230, rewardPerLevel: 23,
  home: "lumen", retreatMoves: "through",
  flee: "The Unfolder closes with a sound like a book shut in an empty hall. Its seams go dim, and it drifts away toward the Lumen Wilds, turning slowly.",
  homeLine: "Over the Lumen Wilds the Unfolder folds once, and again, into a shape the eye will not hold, smaller each time, until there is only a seam of gold in the air, and then not that.",
  arrive: "The ground here is stamped flat in great cross-shaped prints, each one sharp-edged, as if a mould had been pressed into the earth. Above them something pale and square turns slowly in the air, gold running in its seams. The Unfolder is here.",
  slain: "The Unfolder's faces fall open one last time and lie flat on the ground, a net of grey stone; the gold drains from its seams, and the light at its heart goes out.",
  gone: "The Unfolder has measured you enough. It folds itself shut and drifts away; somewhere else, the ground will be stamped flat.",
});
export const UNFOLDER_APERTURE = 8; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the Machine Queen's

// ---------------------------------------------------------------- how it joins the pool (world-beasts.ts POOL_FRESH)
// A fresh-ground member: it may take a section only on the Wayfarer's first entry into it (save.explored has no record of it), at its
// own hashed roll (`version` names the roll's stream), its weight's share of the free beasts' weights (1 each, as the late members'), so
// every section an existing journey has entered is claimed exactly as before. `lumen`: its weight in the Lumen Wilds.
export const UNFOLDER_POOL = Object.freeze({ version: 1, weight: 1, lumen: 3, region: "alien", regionVersion: 5 });

// ---------------------------------------------------------------- the numbers
export const UNFOLDER = Object.freeze({
  version: 1,
  // its size (Tim, 2026-12-28: "the cube could be shrunk a little bit"): 10% under its first 3.5-tile face (×0.9), and with it its body,
  // its reach and the footprints its nets, sweep, rolls, cage and grid lay down (their damage and its health unchanged)
  face: 3.15, // a face's side (tiles): the cube's edge and every net's cell
  radius: 1.44, // its body radius for hits (tiles)
  hover: 2, // how high the closed cube floats (tiles, the two levels)
  // flight: tiles a second, radians a second it turns its drift, the ring it keeps round its quarry, how far it sees, the inset from the
  // section's edge it keeps, and the section's size when the world does not say
  fly: Object.freeze({ speed: 2.4, fast: 9, standoff: 3.78, sight: 12, inset: 1.44, size: 32 }),
  // its turning: the closed cube's spin and tilt (radians a second, radians), slower while open; the inner cube counter-rotates
  spin: Object.freeze({ closed: .7, open: .2, tilt: .42, inner: -1.3 }),
  // opening and closing: s to unfold (from a move's start), s it stays open after its move (its punish window), s to fold shut
  open: Object.freeze({ unfold: .35, linger: 1, fold: .4, closedAt: .35 }),
  // the damage it takes: closed nothing (its seams sealed); open its core takes `open` times every blow
  taken: Object.freeze({ closed: 0, open: 2.5 }),
  first: 1.4, // s before its first move once roused
  gap: 1.5, // s it waits, closed, between one move's fold and the next move
  // melee into the closed cube: it bounces off, the Wayfarer staggered `stunMs` and pushed back `push` tiles, at most once every `every`
  // ms; `reach` tiles past its body
  bounce: Object.freeze({ stunMs: 380, push: .55, reach: 1.17, every: 450 }),
  // Net Stamp: it tracks her for `track` of its wind-up, rising `lift` tiles; the last `drop` s it plunges flat. The cross: four faces in
  // a column through her (one ahead, two behind) and one either side of the face over her; its gaps are safe.
  stamp: Object.freeze({ track: .62, lift: .8, drop: .2, pad: .15 }),
  // Strip Sweep: six faces in a line from its core, swung like a clock hand through `sweep` radians over its active time, starting
  // `lead` of the sweep behind her; low and thin at the tip (its last face, from `tipFrom` faces out): jump it there.
  strip: Object.freeze({ faces: 6, sweep: 4.4, lead: .38, tipFrom: 5, alt: .35, pad: .2 }),
  // Edge Roll: closed, it tumbles face over face `tumbles` times down a lane aimed at her (tracked for `track` of the wind-up); each
  // landing strikes its footprint
  roll: Object.freeze({ tumbles: 4, track: .55, pad: .15 }),
  // Crown: a cage `half` tiles either side round her (tracked for `track` of the wind-up) lands as the wind-up ends; it folds inward
  // after `close` s unless she breaks a face (`break` of its health dealt to it while the cage stands) or was outside it as it landed;
  // the walls are temporary blockers (at most 4: unfolder-hooks.ts holds her inside)
  crown: Object.freeze({ half: 1.575, close: 1.6, break: .04, track: .5, fold: .3, pad: .15, alt: 1.6 }),
  // Theorem: its faces rise in a ring and beams run along their edges: a grid over `size` tiles round her, `lines` lines (half one way,
  // half the other; at most the cap), each armed in turn `stagger` s apart after a `tell` s glow, firing for `beam` s, `half` wide
  // (`tell` was .45 s before the world-beast floor of 2026-12-31, beast-tells.ts BEAST_TELLS.floor: the first line had only that long)
  theorem: Object.freeze({ size: 8.1, lines: 18, stagger: .17, tell: .62, beam: .18, half: .28, alt: 3.2 }),
  // the Hypercube (at `at` of its health): the inner cube (`inner` of the outer's size); its paired stamp lands `pairDelay` s after the
  // first, turned `pairTurn`; its Edge Roll's second lane turned `rollTurn` (to a hashed side), its landings half a tumble behind
  hyper: Object.freeze({ at: .5, inner: .55, pairDelay: .55, pairTurn: Math.PI / 4, rollTurn: .7, rise: 2.6 }),
  text: Object.freeze({
    hyper: "The Unfolder's faces swing wide and a second cube unfolds from inside it, turning the other way. The Hypercube!",
    bounce: "Your blow rings off its sealed faces and throws you back.",
    caged: "Four faces slam down round you! Break one, or it folds shut.",
    broken: "A face cracks and falls: the cage is open!",
    theorem: "Its faces rise in a ring and lines of light run along their edges.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (the shared world-beast calibration, BEAST_THREAT): the Net Stamp and the Crown are its big hits (two or three
// take a strong build), the Strip a heavy one, each Edge Roll landing and each Theorem line chip. Wind-ups are the base ones (the game's
// world-boss pacing stretches them: monster-pack.ts packWindupScale). Its own frame runs every move (unfolder-moves.ts).
export const UNFOLDER_ATTACKS = Object.freeze({
  unfStamp: { id: "unfStamp", name: "Net Stamp", range: [0, 8.1], cooldown: 6, windup: 1, active: .7, recover: .6, damage: 1.6, big: true, shape: "cross", tags: ["ground"], text: "It flies over you and unfolds into a cross; the cross's shadow is marked on the ground, and it slams flat. Step into a gap between its arms, or roll." },
  unfStrip: { id: "unfStrip", name: "Strip Sweep", range: [0, 6.3], cooldown: 7, windup: .8, active: .9, recover: .6, damage: 1, shape: "strip", tags: ["ground", "sweep"], text: "It lays its six faces out in a line and swings them round like a clock hand; the arc it will sweep is marked. Get behind the hand, roll through it, or jump it at the tip." },
  unfRoll: { id: "unfRoll", name: "Edge Roll", range: [1.62, 9], cooldown: 8, windup: .7, active: 1.1, recover: .8, damage: .8, shape: "cube", closed: true, tags: ["ground", "charge"], text: "Shut tight, it tumbles face over face down a marked lane, each face striking where it lands. Step off the lane." },
  unfCrown: { id: "unfCrown", name: "Crown", range: [0, 3.6], cooldown: 12, windup: .9, active: 1.6, recover: .7, damage: 1.45, big: true, shape: "crown", tags: ["ground", "grab"], text: "Four faces slam down round you as walls. Step out before they land; caged, break one face, or roll as they fold shut." },
  unfTheorem: { id: "unfTheorem", name: "Theorem", range: [0, 10.8], cooldown: 14, windup: 1.2, active: 3.8 /* 3.6 before the tell floor: the last line (17 x .17 + .62 + .18 = 3.69 s) still fires */, recover: .6, damage: .35, shape: "theorem", tags: ["ranged", "beam"], text: "Its faces rise in a ring and a grid of thin lines is drawn over the ground round you; one at a time each line flares. Step off each as it brightens." },
});
export const UNFOLDER_MOVES = Object.freeze(Object.keys(UNFOLDER_ATTACKS));
// ---------------------------------------------------------------- its configurations (Tim, 2026-12-27: "more than the cross")
// The Net Stamp lands one of the cube's eleven nets, picked per cast (a weighted, hashed pick: unfolder-moves.ts pickNet). A net is
// six face cells [u, v] in face units, `u` along the stamp's heading, `v` to its left; the first cell is the hub, the face that comes
// down over the Wayfarer (the cube's bottom face; every other face hinges off it). Each hub has an empty neighbour cell (a gap or the
// open ground past the net's edge), so the nearest safe ground is never further than the classic cross's (tests/unfolder-forms.test.ts).
// The cells inside a net's bounding box that it leaves empty are its safe tiles; the ground mark draws exactly these cells.
export const UNFOLDER_NETS = Object.freeze([
  { id: "cross", weight: 3, cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0]] }, // the classic cross: a column of four, an arm either side of the hub
  { id: "flag", weight: 1, cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [2, 0], [1, -1]] },
  { id: "hook", weight: 1, cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [2, 0], [-1, -1]] },
  { id: "tee", weight: 1, cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [2, 0], [2, -1]] },
  { id: "spur", weight: 1, cells: [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 1], [2, 0]] },
  { id: "kink", weight: 1, cells: [[0, 0], [1, 0], [-1, 0], [0, 1], [1, -1], [2, -1]] },
  { id: "hammer", weight: 1, cells: [[0, 0], [0, 1], [0, -1], [1, 0], [2, 0], [3, 0]] },
  { id: "zed", weight: 1, cells: [[0, 0], [1, 0], [-1, 0], [2, 0], [-1, 1], [2, -1]] },
  { id: "step", weight: 1, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [2, -1], [-1, 1]] },
  { id: "ledge", weight: 1, cells: [[0, 0], [-1, 0], [-2, 0], [0, 1], [1, 1], [2, 1]] }, // three and three, offset
  { id: "stair", weight: 1, cells: [[0, 0], [1, 0], [0, 1], [1, -1], [-1, 1], [2, -1]] }, // two, two and two: a staircase
].map((n) => Object.freeze({ ...n, cells: Object.freeze(n.cells.map((c) => Object.freeze(c))) })));
// The other moves' shapes come in forms too (presentation only: their footprint, and so their marks and hit tests, never change). Picked
// per cast, hashed. strip: "line" flat on the ground, "stairs" stepping down from the core to a low tip, "twist" a ribbon standing on
// edge at the core and lying flat at the tip; crown: its lid a "vee" of two leaning faces or a "stack" of two turning flat over each
// other; theorem: a tilted "ring", a rising "spiral", or a "fan" standing behind the core. The Edge Roll's shaking loose opens into a
// hashed net.
export const UNFOLDER_FORMS = Object.freeze({ strip: Object.freeze(["line", "stairs", "twist"]), crown: Object.freeze(["vee", "stack"]), theorem: Object.freeze(["ring", "spiral", "fan"]) });
// Its motion (presentation; unfolder-rig.ts): floaty drift, snappy settling.
//   stagger   of its opening, how far apart its faces start (a share of the opening): a net's deeper hinges `depth` later, each swinging
//             for `span`; the other shapes' faces `order` apart, in turn
//   back      the overshoot of each face's snap (an ease-out-back constant: 0 none)
//   seam      closed, how far its faces stand off the cube (tiles: `base` always, `breathe` more on a slow swell, each face its own phase),
//             and how fast it breathes (radians a second)
//   wobble    each face's own slow turn about its in-plane axes (radians) and its rate (radians a second)
//   leak      the light leaking through its seams while it is shut (the core's glow behind its front faces)
//   flourish  between moves, closed, it rearranges its own faces once (at `chance`, if the wait allows: `dur` s, `margin` s spare), every `idle`
//             s while it drifts unroused; kinds: "burst" (out along their normals, turned a quarter, snapped back), "carousel" (the four
//             sides slid out and round a quarter turn), "tower" (stacked into a floating column), "ring" (spread flat round its centre)
export const UNFOLDER_MOTION = Object.freeze({
  stagger: Object.freeze({ depth: .14, span: .55, order: .07 }), back: 1.25,
  seam: Object.freeze({ base: .1, breathe: .14, rate: 1.3 }), wobble: Object.freeze({ amp: .045, rate: .9 }), leak: .55,
  flourish: Object.freeze({ dur: 1.25, margin: .2, chance: .7, idle: 6.5, kinds: Object.freeze(["burst", "carousel", "tower", "ring"]) }),
});

// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const UNFOLDER_WEIGHTS = Object.freeze({ unfStamp: 4, unfStrip: 3, unfRoll: 3, unfCrown: 2, unfTheorem: 2 });
// Bounded pools on it (made once, e.unfFx): ground marks (crosses, the sweep's arc, roll footprints, the cage), Theorem lines (its
// hazard entries: at most 18), cage walls (temporary blockers: at most 4), bursts.
export const UNFOLDER_CAPS = Object.freeze({ marks: BEAST_TELL_KINDS.unfolder.cap /* its tells (beast-tells.ts; 16 before) */, lines: 18, walls: 4, bursts: 12, actors: 1 });

// ---------------------------------------------------------------- its first kill (on top of the world-beast bounty, Sigil and Echo)
// A Net Fragment, a crafting material (save.materials.netFragment), once: the first kill only (the pool's first spoils, game.ts
// takeFirstSpoils, which is saved: save.worldBeasts.unfolder.spoils).
export const UNFOLDER_SPOILS = Object.freeze({ material: "netFragment", count: 1, word: "net fragment",
  text: "A Net Fragment: a hinged square of pale stone, gold still in its seam. It folds one way only." });

// ---------------------------------------------------------------- its Echo: Fold (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill, owned once), or on load for an Unfolder slain
// before (grantSlainEchoes reads save.worldBeasts.unfolder.slain). Each Rift Step leaves a stone face where it began (a 1-tile square);
// `delay` s later it stamps down, striking every foe on it for `share` of her weapon's hit (game.ts artPower, through the glyph
// world's blast: every damage-taken multiple a foe has). At most `pool` faces wait at once (the oldest gives way); a new area drops them.
export const FOLD_ECHO_ID = UNFOLDER_ID;
export const FOLD = Object.freeze({ delay: .5, share: .6, half: .5, pad: .35, pool: 3, color: "#e8c46a" });
export const FOLD_TEXT = `Each Rift Step leaves a stone face where you stood; ${FOLD.delay} s later it stamps down for ${Math.round(FOLD.share * 100)}% of your weapon's hit on every foe on it.`;
export const FOLD_ECHO = Object.freeze({ name: "Fold", cost: 2, trigger: "rift", module: "foldStamp", creature: UNFOLDER_NAME, certain: true, text: FOLD_TEXT });
