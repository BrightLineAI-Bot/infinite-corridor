// The Watcher's arc, step 9: the hidden conditions (docs/narrative-bible.md section 9, "The two endings"; Tim, 2026-12-08).
//
// If, when the Watcher falls, all four of these are held, its last breath asks for Touch, not the killing blow (watcher-fight.ts
// watcherLastBreath; the game holds it on its last breath and lays the Touch at the pupil):
//   pages    the Torn Pages whole (every Reading's page found: torn-pages.ts pagesFound);
//   open     the last line left open (the Listener's ending choice: far-array.ts farArray.ending "open");
//   suit     Wenna's suit folded and carried (save.lore.second.suit), offered at her body: the green-grey suit laid folded beside her
//            at the trail's end (second-wayfarer.ts, the sixth sighting's trace, read), refolded properly and taken, the mask left
//            with her (interactions.ts adds the action to the read trace; the trace's own actions are unchanged);
//   dreamer  every line of the Far Sleep's key-holding dreamer heard (recitations.ts `silverkey`, "A dreamer holding a tarnished
//            key"; lore.ts heardLine, from whoever spoke it).
// None of the four is ever listed: not under The Watcher, not in any tab, never to the spider. Each leaves one odd line when met,
// written once in the Journal under the heading of the thing it belongs to (the Torn Pages, the Far Gate, the Second Wayfarer, the
// Far Sleep), saying nothing of the eye or of what it is for. The game looks every `every` seconds of play (game.ts updateFrame);
// nothing is per frame, nothing is generated, placed or rolled.
//
// Save: save.lore.second.suit (true, or absent; second-wayfarer.ts ensureSecondWayfarer), and the Journal lines (recordId
// `watcher-odd:<id>`). Pure rules: no DOM.
import { pagesFound } from "./torn-pages.js?v=r1300-cf23cbb8c19e";
import { READINGS, READING_ORDER, heardLine } from "./lore.js?v=r1300-cf23cbb8c19e";
import { RECITATIONS } from "./recitations.js?v=r1300-cf23cbb8c19e";
import { SECOND_WAYFARER, secondDone } from "./second-wayfarer.js?v=r1300-cf23cbb8c19e";

const f = Object.freeze;
export const WATCHER_HIDDEN = f({
  conditions: f(["pages", "open", "suit", "dreamer"]),
  dreamer: "silverkey", // the Far Sleep's dreamer holding a tarnished key (recitations.ts RECITERS)
  every: 2, // seconds of play between looks (game.ts)
  prefix: "watcher-odd:",
  // The odd lines: one each, under the heading of what it belongs to. Original; quiet; none names the eye, the lid or a gate.
  odd: f({
    pages: f({ title: "The Torn Pages", line: "The torn pages lie flat only against one another now. Kept between other paper they curl away from it, as if from a draught." }),
    open: f({ title: "The Far Gate", line: "Some nights, at the edge of sleep, a line goes on that was never finished. You do not finish it either. You let it go on." }),
    suit: f({ title: SECOND_WAYFARER.title, line: "Her suit weighs almost nothing in the pack. Now and then you find its collar turned in again, the way she had it, though you folded it out flat." }),
    dreamer: f({ title: READINGS.dreamlands.name, line: "The dreamer with the tarnished key has nothing left to tell you. The last time, he looked a long while at your hands, as if he expected to see something in them." }),
  }),
  // At her body: the offer, and what it says.
  suit: f({
    action: "fold",
    label: "Fold her suit and carry it",
    folded: "You lift the green-grey suit and fold it again the way it should be done, sleeve over sleeve, the collar out flat. Folded properly it takes almost no room. You leave the mask with her.",
    already: "Her suit is in your pack, folded properly. The mask stays with her.",
  }),
});
const H = WATCHER_HIDDEN;

// ------------------------------------------------------------------------------------------------ the four (read only)
export const pagesWhole = (save) => pagesFound(save).length >= READING_ORDER.length;
export const lastLineOpen = (save) => save?.farArray?.ending === "open";
export const suitCarried = (save) => save?.lore?.second?.suit === true;
export function dreamerHeard(save) {
  const n = RECITATIONS[H.dreamer]?.length || 0, hex = save?.lore?.heard?.[H.dreamer];
  if (!n || typeof hex !== "string" || hex.length < Math.ceil(n / 4)) return false;
  for (let i = 0; i < n; i++) if (!heardLine(save, H.dreamer, i)) return false;
  return true;
}
const HELD = f({ pages: pagesWhole, open: lastLineOpen, suit: suitCarried, dreamer: dreamerHeard });
// The conditions held now, in the table's order.
export const watcherHiddenHeld = (save) => H.conditions.filter((id) => HELD[id](save));
// All four held: the last breath asks for Touch.
export const watcherGateAsked = (save) => H.conditions.every((id) => HELD[id](save));

// ------------------------------------------------------------------------------------------------ the odd lines
const journalHas = (save, id) => Array.isArray(save?.narrative?.journal) && save.narrative.journal.some((j) => j?.recordId === id);
// Writes the odd line of each condition held whose line is not yet written. Returns their ids (usually none). Cheap: a condition
// whose line is written is not looked at again.
export function watcherOddLines(save) {
  if (!save?.narrative) return [];
  const out = [];
  for (const id of H.conditions) {
    const recordId = `${H.prefix}${id}`; if (journalHas(save, recordId) || !HELD[id](save)) continue;
    (save.narrative.journal ||= []).push({ recordId, instanceKey: `record:${recordId}`, title: H.odd[id].title, text: H.odd[id].line, provenance: "original" });
    out.push(id);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the suit, at her body
// Is the suit offered at this object: her body (the trail's last trace, read where it was laid, not passed at sea), the suit not yet
// carried?
export function secondSuitOffered(save, o) {
  const s = save?.lore?.second, last = SECOND_WAYFARER.sightings - 1;
  return o?.kind === "secondTrace" && o.index === last && o.state === "read" && secondDone(save) && !(Array.isArray(s?.passed) && s.passed.includes(last)) && !suitCarried(save);
}
// Folding it and taking it: save.lore.second.suit. Returns { ok, first, message }.
export function foldSecondSuit(save, o) {
  if (suitCarried(save) && o?.kind === "secondTrace") return { ok: true, first: false, message: H.suit.already };
  if (!secondSuitOffered(save, o)) return { ok: false, first: false, message: "Nothing here to fold." };
  save.lore.second.suit = true;
  return { ok: true, first: true, message: H.suit.folded };
}
