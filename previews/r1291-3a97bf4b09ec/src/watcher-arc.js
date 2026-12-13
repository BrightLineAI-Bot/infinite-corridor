// The Watcher's arc (docs/narrative-bible.md section 9; Tim, 2026-12-08: "I want there to be a point"). A spine across the whole
// game that ends at the Watcher, past 1000; most of its beats are things a player already does, and they gather quietly in the
// Journal under The Watcher, the heading the shrines already write to.
//
// Built here, step 1 of the arc's build order (2026-12-13): scenes for the beats that already exist, and the Watcher heading in the
// Journal. Six beats, each the first time something the game already has happens:
//   - the first fold by a Watcher's tomb or shrine (game.ts touchWatcherTomb)  -> The Eye That Does Not Close
//   - the first Listener felled (far-array.ts listenerFelled)                  -> What Answered
//   - the seventh bell rung (bells.ts ringBell)                                -> Seven at the Door
//   - Abel Corwin's statue reached (surveyor.ts visitSurveyorStatue)            -> The Last Map
//   - the last Torn Page read (torn-pages.ts readTornPage)                     -> The Last Book
//   - the Second Wayfarer's last sighting (second-wayfarer.ts)                 -> The Folded Suit
// At its beat each writes one Journal line under The Watcher and plays its scene once (scenes.ts; one waits while another plays).
// A journey that passed a beat before this release keeps everything it had; the Watcher tab offers that beat's scene to watch
// when the player chooses (watcherBeatsOwed), and writes its line then. Nothing is generated, placed or rolled: no world, crossing
// or reward changes, so no version is needed. The Uncut Key, its wards and every later step are not built yet.
//
// Save: no new state. The beats read what is already kept (the Journal, save.farArray, save.lore); the scenes use save.scenes
// (and its additive `waiting` list). Pure rules: no DOM, nothing per frame.
import { queueOrWaitScene, SCENE_DEFINITIONS } from "./scenes.js?v=r1291-3a97bf4b09ec";
import { bellsRung, BELLS } from "./bells.js?v=r1291-3a97bf4b09ec";
import { pagesFound } from "./torn-pages.js?v=r1291-3a97bf4b09ec";
import { READING_ORDER } from "./lore.js?v=r1291-3a97bf4b09ec";
import { secondDone } from "./second-wayfarer.js?v=r1291-3a97bf4b09ec";

// Read-only views of save.scenes (the spider's tools must never write the save).
const witnessedOf = (save) => (save?.scenes?.witnessed && typeof save.scenes.witnessed === "object" ? save.scenes.witnessed : {});
const journalHas = (save, id) => Array.isArray(save?.narrative?.journal) && save.narrative.journal.some((j) => j?.recordId === id);

// The arc's one data table (the bible's WATCHER_ARC). Each beat: its scene (scenes.ts), its Journal line, and whether a journey
// has passed it (read from state the game already keeps).
export const WATCHER_ARC = Object.freeze({
  heading: "The Watcher",
  journalPrefix: "watcher-beat:",
  beats: Object.freeze([
    Object.freeze({ id: "eye", scene: "watcher-eye", movement: "The Lid",
      line: "On the tomb's stone the lid is cut shut, and under it, finer, the eye is cut open. It was open before you came up the hill.",
      passed: (save) => journalHas(save, "watcher-tomb") }),
    Object.freeze({ id: "answered", scene: "watcher-answered", movement: "What Answered",
      line: "The Listener fell. For a long while it had answered whatever called out into the Corridor. Farther out, the quiet it left was noticed.",
      passed: (save) => (Number(save?.farArray?.listeners) || 0) >= 1 }),
    Object.freeze({ id: "door", scene: "watcher-door", movement: "What Answered",
      line: "When the seventh bell rang, the Daughter's door shut behind the last of them. Its keyhole is cut like an open eye. She has never looked through it.",
      passed: (save) => bellsRung(save).length >= BELLS.count }),
    Object.freeze({ id: "map", scene: "watcher-map", movement: "What Answered",
      line: "At Corwin's statue the chain lay along the Atlas. For a moment one bearing ran on past a thousand sections, straight, as if measured to something. Then the paper there was blank.",
      passed: (save) => save?.lore?.surveyor?.statueSeen === true }),
    Object.freeze({ id: "book", scene: "watcher-book", movement: "Being Read",
      line: "The Tome's last book has begun to fill with your days. Where the writing stops, someone has drawn a lid, shut.",
      passed: (save) => pagesFound(save).length >= READING_ORDER.length }),
    Object.freeze({ id: "suit", scene: "watcher-suit", movement: "Being Read",
      line: "Wenna Callow's suit lay folded beside her, the mask on top, by hands that had only ever seen it done. The collar was turned in, sharp, like the cut of a key.",
      passed: (save) => secondDone(save) }),
  ]),
});
const BEAT = Object.freeze(Object.fromEntries(WATCHER_ARC.beats.map((b) => [b.id, b])));
export const watcherBeatOf = (id) => BEAT[id] || null;
const journalId = (b) => `${WATCHER_ARC.journalPrefix}${b.id}`;

// A beat has happened (the game calls this where it happens, after the thing itself is saved). Writes its Journal line once and
// plays its scene once (or keeps it waiting behind another). Returns true the first time, false after, or when not yet passed.
export function watcherBeat(save, id) {
  const b = BEAT[id]; if (!b || !save?.narrative || !b.passed(save)) return false;
  const journal = (save.narrative.journal ||= []), first = !journal.some((j) => j?.recordId === journalId(b));
  if (first) journal.push({ recordId: journalId(b), instanceKey: `record:${journalId(b)}`, title: WATCHER_ARC.heading, text: b.line, provenance: "original" });
  if (!witnessedOf(save)[b.scene]) queueOrWaitScene(save, b.scene, `beat:${b.id}`);
  return first;
}

// Beats this journey has passed whose scene it has not seen and is not about to (a journey from before 2026-12-13, or a scene
// skipped by a crash before it began). The Watcher tab offers each to watch.
export function watcherBeatsOwed(save) {
  const s = save?.scenes || {}, seen = witnessedOf(save), waiting = new Set(Array.isArray(s.waiting) ? s.waiting : []);
  return WATCHER_ARC.beats.filter((b) => b.passed(save) && !seen[b.scene] && s.pending?.sceneId !== b.scene && !waiting.has(b.scene));
}
// The scenes of the arc already witnessed, in the arc's order (each replays from the Watcher tab).
export function watcherScenesWitnessed(save) {
  const seen = witnessedOf(save);
  return WATCHER_ARC.beats.filter((b) => seen[b.scene]).map((b) => SCENE_DEFINITIONS[b.scene]);
}
// The Journal lines under The Watcher, in the order they were written (the tombs', the daises' and the beats').
export function watcherEntries(save) {
  return (Array.isArray(save?.narrative?.journal) ? save.narrative.journal : []).filter((j) => j?.title === WATCHER_ARC.heading);
}
// Whether the Journal shows the Watcher tab: only once something under it has been met, so the heading is never a spoiler.
export function watcherTabShown(save) { return watcherEntries(save).length > 0 || WATCHER_ARC.beats.some((b) => b.passed(save)); }

// What the spider may know of the arc (hunter-rules.ts known_lore): only what the player has met. A beat's Journal line once it is
// written; its scene's words only once the scene was witnessed; the tombs' and daises' lines as written. Never a beat not passed.
export function watcherKnown(save) {
  const w = witnessedOf(save), out = [];
  for (const b of WATCHER_ARC.beats) {
    const line = journalHas(save, journalId(b)), seen = w[b.scene] === true; if (!line && !seen) continue;
    const def = SCENE_DEFINITIONS[b.scene];
    out.push({ title: def.title, ...(line ? { journal: b.line } : {}), ...(seen ? { scene: def.shots.map((q) => q.caption).join(" ") } : {}) });
  }
  for (const j of watcherEntries(save)) if (!String(j.recordId || "").startsWith(WATCHER_ARC.journalPrefix)) out.push({ title: WATCHER_ARC.heading, journal: String(j.text || "") });
  return out;
}
