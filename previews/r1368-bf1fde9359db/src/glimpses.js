// Glimpses (release 193; docs/narrative-bible.md section 5). A Glimpse is a short first-person scene: the Corridor seen
// for a few seconds through someone's, or something's, eyes. This module holds the catalogue and the rules (where a
// Glimpse may surface, how rarely it repeats, which fragment it gives); the drawing lives in glimpse-render.ts.
// Pure data and rules: no DOM.
import { readingAt, bookPieces, ensureLore, creditPiece } from "./lore.js?v=r1368-bf1fde9359db";
import { saveFrame } from "./journey-start.js?v=r1368-bf1fde9359db";

// `human` places a Glimpse on the drift from human residue (1) to the wholly unhuman (0). Near Ember Refuge the
// Corridor offers mostly human Glimpses, far out mostly unhuman ones, but every region keeps some of the other end.
export const GLIMPSES = {
  wagonAtDusk: { name: "The Wagon at Dusk", human: 1, seconds: 14, eyes: "two", reduced: [.18, .55, .9] },
  lanternFaceted: { name: "The Lantern, Faceted", human: .55, seconds: 12, eyes: "compound", reduced: [.2, .6, .92] },
  theRule: { name: "The Rule", human: 0, seconds: 13, eyes: "none", reduced: [.25, .6, .95] },
  // Release 199: the first batch of the full suite.
  // 2026-12-08 (Tim: "put it in the game"): `pixel` names the PIXEL_SEQUENCES entry that draws this Glimpse with the pixel
  // engine (pixel-scenes.ts, pixel-story.ts); Glimpses without it keep their painted renderer (glimpse-render.ts).
  theSky: { name: "The Sky", human: .95, seconds: 15, eyes: "two", reduced: [.2, .45, .75], pixel: "glimpseSky" },
  rainAtWindow: { name: "Rain at the Window", human: 1, seconds: 14, eyes: "two", reduced: [.2, .59, .85] },
  underTheIce: { name: "Under the Ice", human: .45, seconds: 13, eyes: "two", reduced: [.2, .6, .75] },
  theSpheres: { name: "The Spheres", human: .1, seconds: 14, eyes: "none", reduced: [.2, .5, .9] },
  edgeLight: { name: "Edge-Light", human: .05, seconds: 13, eyes: "none", reduced: [.2, .55, .9] },
  glyphRain: { name: "Glyph Rain", human: .2, seconds: 13, eyes: "other", reduced: [.1, .5, .62] },
  // Release 203: horror and violence (Tim: "some of the scenes need to be scenes of horror … some of them should be violent").
  fourthFloor: { name: "The Fourth Floor", human: .95, seconds: 14, eyes: "two", reduced: [.2, .5, .8], mature: true },
  theHunt: { name: "The Hunt", human: .4, seconds: 12, eyes: "heat", reduced: [.3, .66, .8], mature: true },
  theTrench: { name: "The Trench", human: .9, seconds: 14, eyes: "two", reduced: [.3, .55, .7], mature: true },
  theDrowning: { name: "The Drowning", human: .7, seconds: 13, eyes: "two", reduced: [.2, .5, .75], mature: true },
  theWheat: { name: "The Wheat", human: .75, seconds: 13, eyes: "two", reduced: [.3, .6, .8], mature: true },
  burningPlain: { name: "The Burning Plain", human: .3, seconds: 15, eyes: "two", reduced: [.2, .5, .8], mature: true },
  // Release 219: the legends. Gilgamesh (Tim: "the legend of Gilgamesh, this is what I meant"): the plant of life lost to a snake.
  thePlant: { name: "The Plant at the Bottom", human: .85, seconds: 16, eyes: "two", reduced: [.08, .38, .76] },
  // Tim, 2026-11-04 (narrative bible, section 1): "a Glimpse from inside a Pentagon wall, for which the Wayfarer is the
  // intrusion". `place` keeps a Glimpse out of the general pool: it surfaces only at its own kind of moment (GLIMPSE_PLACED).
  insideTheWall: { name: "Inside the Wall", human: 0, seconds: 13, eyes: "none", reduced: [.2, .58, .9], place: "pentagon" },
  // Tim, 2026-11-15 (narrative bible, section 1: "a rare Glimpse can show the Corridor's own dwellers dreading a figure that keeps
  // returning, told so the player recognises themselves only at the end"). Through the eyes of one of the Corridor's own, at a
  // shutter at night: the Wayglass down the road brightens, a figure stands up out of its light and walks this way; a grey hand
  // closes the shutter to a slit, and the figure passes: a covered face, a muted green cloak, a glint of bronze. Offered only on
  // entering a crossing where the Wayfarer's dread is live, after a few deaths (lore.ts WAYFARER_DREAD); seen once.
  theShutter: { name: "The Shutter", human: .6, seconds: 14, eyes: "two", reduced: [.18, .52, .86], place: "returning" },
  // The Watcher's arc, step 8 (docs/narrative-bible.md section 9, "After either ending"): the returning Glimpses. Through the eyes of
  // the Corridor's own, on ground first seen after the Watcher's ending, someone watches a figure come back from out where the eye
  // was. Offered on entering a crossing there (watcher-after.ts watchedGlimpseOffered), in this order, each seen once. Wordless,
  // drawn by the pixel engine (pixel-scenes.ts PIXEL_SEQUENCES).
  //   The Road Back      from a doorway at dusk, a figure small on the far road, walking in from where the fires used to burn.
  //   The Tideline       at dawn, from behind someone at the water's edge: farther along it the figure stands, its back to the sea.
  //   The Lamp Put Out   at night across a lane: the figure passes under the window, and the lamp in it goes out.
  watchedRoad: { name: "The Road Back", human: .7, seconds: 15, eyes: "two", reduced: [.2, .5, .8], place: "watched", pixel: "glimpseWatchedRoad" },
  watchedShore: { name: "The Tideline", human: .75, seconds: 15, eyes: "two", reduced: [.2, .5, .8], place: "watched", pixel: "glimpseWatchedShore" },
  watchedLamp: { name: "The Lamp Put Out", human: .8, seconds: 15, eyes: "two", reduced: [.2, .5, .8], place: "watched", pixel: "glimpseWatchedLamp" },
};
// The general pool (every Glimpse without a `place`), in catalogue order; GLIMPSE_ALL also holds the placed ones.
export const GLIMPSE_ALL = Object.keys(GLIMPSES);
export const GLIMPSE_ORDER = GLIMPSE_ALL.filter((id) => !GLIMPSES[id].place);
// Placed Glimpses by the moment that may surface them ("pentagon": reading marks in a Pentagon's wall for the first time).
export const GLIMPSE_PLACED = Object.fromEntries([...new Set(GLIMPSE_ALL.map((id) => GLIMPSES[id].place).filter(Boolean))].map((k) => [k, GLIMPSE_ALL.filter((id) => GLIMPSES[id].place === k)]));
// How often each kind of moment surfaces a Glimpse, and how many times one Glimpse may ever be seen in a journey.
// Release 215 (Tim): story beats come from strange things (always), not from felling trees; ruins and crossings rarely.
export const GLIMPSE_CHANCE = { strange: 1, touch: .15, crossing: .2, pentagon: .25, returning: 1, watched: 1 }; // returning, watched: the rarity is in the cue (lore.ts dreadGlimpseOffered, watcher-after.ts watchedGlimpseOffered)
export const GLIMPSE_MAX_SEEN = 1; // release 481 (Tim: "I shouldn't be [seeing] the same glimpses multiple times... just see them once, and then if I wanna see them again... look in the book"): was 3
// Depth (sections from the Refuge) at which the Corridor has wholly forgotten it was human.
export const GLIMPSE_DRIFT_DEPTH = 40;
export const GLIMPSE_FLOOR = .15; // the least weight any Glimpse keeps anywhere

export function glimpseSeen(save, id) { return Math.max(0, Number(save.lore?.glimpses?.[id]) || 0); }
// The human-ness the Corridor leans toward at this section: 1 at the Refuge, 0 at GLIMPSE_DRIFT_DEPTH and beyond.
export function humanDrift(rx, ry) { return Math.max(0, 1 - (Math.abs(Number(rx) || 0) + Math.abs(Number(ry) || 0)) / GLIMPSE_DRIFT_DEPTH); }
export function glimpseWeight(id, rx, ry) { return Math.max(GLIMPSE_FLOOR, 1 - Math.abs(GLIMPSES[id].human - humanDrift(rx, ry))); }

// Picks the Glimpse for a moment here, or null. Unseen Glimpses come first; once all are seen, one may return until
// it has been seen GLIMPSE_MAX_SEEN times. `rand` returns [0, 1).
// Release 293 (Tim: "a child safety setting... it turns off the terrifying or horror glimpses... the creatures and monsters
// are fine, but the glimpses that show like people getting killed... should be turned off"): with `family`, Glimpses marked
// `mature` (release 203's horror and violence) never surface. They stay in the save; turning the setting off brings them back.
export const glimpseAllowed = (id, family = false) => !!GLIMPSES[id] && !(family && GLIMPSES[id].mature);
export function pickGlimpse(save, rx, ry, rand, { family = false } = {}) {
  const order = GLIMPSE_ORDER.filter((id) => glimpseAllowed(id, family)), unseen = order.filter((id) => !glimpseSeen(save, id));
  const pool = unseen.length ? unseen : order.filter((id) => glimpseSeen(save, id) < GLIMPSE_MAX_SEEN);
  if (!pool.length) return null;
  const weights = pool.map((id) => glimpseWeight(id, rx, ry)), total = weights.reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll < 0) return pool[i]; }
  return pool[pool.length - 1];
}
// Should this moment surface a Glimpse? Returns its id or null.
export function glimpseFor(save, kind, rx, ry, rand, options = {}) {
  if (!(rand() < (GLIMPSE_CHANCE[kind] || 0))) return null;
  if (GLIMPSE_PLACED[kind]) return GLIMPSE_PLACED[kind].find((id) => glimpseAllowed(id, options.family) && glimpseSeen(save, id) < GLIMPSE_MAX_SEEN) || null; // a placed Glimpse, once
  return pickGlimpse(save, rx, ry, rand, options);
}

// Records a Glimpse as witnessed at this section. The first sighting of a Glimpse gives the region one of its
// Glimpse fragments. Returns { readingId, piece, completed } when a fragment is found, else null.
export function witnessGlimpse(save, id, rx, ry) {
  ensureLore(save);
  if (!GLIMPSES[id]) return null;
  const first = !glimpseSeen(save, id);
  save.lore.glimpses[id] = glimpseSeen(save, id) + 1;
  if (!first) return null;
  const readingId = readingAt(rx, ry, saveFrame(save)), have = save.lore.pieces[readingId] || [];
  return creditPiece(save, readingId, bookPieces(readingId).find((p) => p.kind === "glimpse" && !have.includes(p.id)));
}
export function witnessedGlimpses(save) { return GLIMPSE_ALL.filter((id) => glimpseSeen(save, id)); }
