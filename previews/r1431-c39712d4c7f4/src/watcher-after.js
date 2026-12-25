// The Watcher's arc, step 8: ground first seen after an ending (docs/narrative-bible.md section 9, "After either ending"; Tim,
// 2026-12-08). Once the Watcher has fallen (watcher-fight.ts watcherFelled; or, from step 9, the Wayfarer has gone through the gate),
// every section first seen afterwards carries atlas `watcherVersion` 2 (watcher.ts WATCHER.version is 1) and `wayfarerDreadVersion`
// 2 (lore.ts WAYFARER_DREAD.watched), and every crossing first entered afterwards carries the dread's 2 on its history. Ground first
// seen before keeps the pins it was given then, so it keeps exactly what it had, before the ending and after it.
//
// What the new pins change, and only there:
//   shrines  every Watcher's tomb above ground (a shrine's, a shelter's) stands open when first seen: the lid pushed back, the stone
//            inside clean, the halo gone (state "opened", as a touched tomb's; `stoodOpen`). It still folds the Wayfarer, every
//            touch (WATCHER_REFOLD), with its own word. The first one seen writes one line under The Watcher. Nothing is laid or
//            moved: the same tombs stand in the same places as they would have; only their state and name differ.
//   hushed   people hush about twice as often (WAYFARER_DREAD.watched.speech), from a pool of their own (lore.ts HUSHED_AFTER_LINES,
//            "They kept it shut for a reason."; the wardens' HUSHED_AFTER_WARDEN_LINES), recorded in save.lore.hushedAfter.
//   cower    lesser creatures cower half as readily again (WAYFARER_DREAD.watched.cower; enemy-behaviour.ts, the board's `watched`).
//   glimpses the returning Glimpses (glimpses.ts watchedRoad, watchedShore, watchedLamp; place "watched"): entering a crossing on
//            such ground offers the next one not yet seen at `glimpse.chance`, hashed per crossing; each seen once.
// The arena, the Refuge (seen long before) and every Lidwarden site are unchanged. Step 10 reopens the eye farther out; nothing here
// builds it. Save: no new fields beyond save.lore.hushedAfter (lore.ts ensureLore) and the Journal line; the pins are Atlas and
// crossing-history fields like every generator's. Pure rules: no DOM, nothing per frame.
import { hashSeed } from "./random.js?v=r1431-c39712d4c7f4";
import { WATCHER } from "./watcher.js?v=r1431-c39712d4c7f4";
import { WAYFARER_DREAD, dreadWatched } from "./lore.js?v=r1431-c39712d4c7f4";
import { watcherFellings } from "./stages.js?v=r1431-c39712d4c7f4";
import { WATCHER_ARC } from "./watcher-arc.js?v=r1431-c39712d4c7f4";
import { GLIMPSE_PLACED, GLIMPSE_MAX_SEEN, glimpseAllowed, glimpseSeen } from "./glimpses.js?v=r1431-c39712d4c7f4";

const f = Object.freeze;
export const WATCHER_AFTER = f({
  version: 2, // atlas `watcherVersion` on ground first seen after an ending (WATCHER.version, 1, before)
  shrine: f({
    name: "Open Tomb of the Watcher",
    where: f(["shrine", "shelter"]), // the tombs above ground; a crypt's (below ground, spent once touched) is left as it was
    journalId: "watcher-after:shrine",
    line: "Out past where you woke, the shrines stand open. Each tomb's lid is pushed back, and the stone inside is clean and dry, as if nothing had ever lain in it.",
    arrive: "The tomb's lid has been pushed back. The stone inside is clean.",
    fold: "The lid is already back, and the eye under it is open. The corridor folds, and you are carried through it.",
  }),
  glimpse: f({ place: "watched", chance: .2 }),
});

// Has the arc ended (the Lid Comes Down; Through the Gate, step 9's `ascended`)?
export const watcherEnded = (save) => watcherFellings(save) > 0 || save?.watcher?.ascended === true;
// The pins for ground first seen now (game.ts loadArea, pinDungeonLayout). Ground seen before keeps its own.
export const watcherGroundVersion = (save) => (watcherEnded(save) ? WATCHER_AFTER.version : WATCHER.version);
export const dreadGroundVersion = (save) => (watcherEnded(save) ? WAYFARER_DREAD.watched.version : WAYFARER_DREAD.version);
// Is this pin (atlas watcherVersion) ground first seen after an ending?
export const watchedGround = (version) => Number(version) >= WATCHER_AFTER.version;

// The tombs above ground on watched ground stand open (game.ts, after placeWatcherOverworld, on every load of such a section). Returns
// how many. Only state and name change; nothing is laid, moved or rolled.
export function openWatcherShrines(map) {
  let n = 0;
  for (const o of map?.objects || []) if (o?.kind === "watcherTomb" && WATCHER_AFTER.shrine.where.includes(o.where)) { o.state = "opened"; o.stoodOpen = true; o.name = WATCHER_AFTER.shrine.name; n++; }
  return n;
}
// The first open shrine seen: one line under The Watcher. True the first time.
export function watcherShrineSeen(save) {
  if (!save?.narrative) return false;
  const journal = (save.narrative.journal ||= []), id = WATCHER_AFTER.shrine.journalId;
  if (journal.some((j) => j?.recordId === id)) return false;
  journal.push({ recordId: id, instanceKey: `record:${id}`, title: WATCHER_ARC.heading, text: WATCHER_AFTER.shrine.line, provenance: "original" });
  return true;
}
// The returning Glimpse still to come (the first in catalogue order not yet seen and allowed), or null.
export function watchedGlimpseNext(save, family = false) {
  return (GLIMPSE_PLACED[WATCHER_AFTER.glimpse.place] || []).find((id) => glimpseAllowed(id, family) && glimpseSeen(save, id) < GLIMPSE_MAX_SEEN) || null;
}
// Does entering this crossing offer a returning Glimpse: watched dread where it is (`version`, game.ts wayfarerDreadHere), one still
// to come, and the hashed roll for this crossing and the Glimpse to come (the same journey, crossing and Glimpse always answer the
// same way, so going in and out of one crossing does not bring them all)?
export function watchedGlimpseOffered(save, crossingId, version) {
  const next = dreadWatched(version) ? watchedGlimpseNext(save) : null; if (!next) return false;
  return (hashSeed(`${save.seed}:watched-glimpse:v${WATCHER_AFTER.version}:${crossingId}:${next}`) % 10000) / 10000 < WATCHER_AFTER.glimpse.chance;
}
