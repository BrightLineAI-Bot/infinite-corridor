// The Watcher's arc, step 9: the hidden conditions (docs/narrative-bible.md section 9, "The two endings"; Tim, 2026-12-08).
//
// If, when the Watcher falls, all four of these are held, its last breath asks for Touch, not the killing blow (watcher-fight.ts
// watcherLastBreath; the game holds it on its last breath and lays the Touch at the pupil):
//   pages    the Torn Pages whole (every Reading's page found: torn-pages.ts pagesFound);
//   open     the last line left open (the Listener's ending choice: far-array.ts farArray.ending "open");
//   suit     Wenna's suit folded and carried (save.lore.second.suit), offered at her body: the green-grey suit laid folded beside her
//            at the trail's end (second-wayfarer.ts, the sixth sighting's trace, read), refolded properly and taken, the mask left
//            with her (interactions.ts adds the action to the read trace; the trace's own actions are unchanged); where her last
//            sighting passed at sea, on the nearest shore instead, where her suit has come ashore (WATCHER_HIDDEN.shore, 2026-12-16);
//   dreamer  every line of the Far Sleep's key-holding dreamer heard (recitations.ts `silverkey`, "A dreamer holding a tarnished
//            key"; lore.ts heardLine, from whoever spoke it).
// None of the four is ever listed: not under The Watcher, not in any tab, never to the spider. Each leaves one odd line when met,
// written once in the Journal under the heading of the thing it belongs to (the Torn Pages, the Far Gate, the Second Wayfarer, the
// Far Sleep), saying nothing of the eye or of what it is for. The game looks every `every` seconds of play (game.ts updateFrame);
// nothing is per frame; nothing is generated, placed or rolled, but her suit ashore (one object, on one section, below).
//
// Save: save.lore.second.suit (true, or absent; second-wayfarer.ts ensureSecondWayfarer), and the Journal lines (recordId
// `watcher-odd:<id>`). Pure rules: no DOM.
import { pagesFound } from "./torn-pages.js?v=r1353-4cc28d0ef71e";
import { hashSeed } from "./random.js?v=r1353-4cc28d0ef71e";
import { READINGS, READING_ORDER, heardLine } from "./lore.js?v=r1353-4cc28d0ef71e";
import { RECITATIONS } from "./recitations.js?v=r1353-4cc28d0ef71e";
import { SECOND_WAYFARER, secondDone, traceSpot } from "./second-wayfarer.js?v=r1353-4cc28d0ef71e";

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
  // Where her last sighting passed at sea there is no body to offer it at (2026-12-16, Tim): her suit comes ashore instead, on the
  // nearest section to that sea that is not open sea (nearest by distance, then by a roll of the seed), within `reach` sections. It is
  // chosen once, the first time any section is loaded after the trail ends so (or after this change), and kept (save.lore.second.shore,
  // `version`); it lies on open ground nearest the edge toward the sea, pinned the first time it is laid. A shore that turns out to
  // hold no open ground is skipped and the next nearest chosen. Nothing else anywhere is laid or changed; once folded it is gone.
  shore: f({
    version: 1,
    reach: 16,
    kind: "secondShoreSuit",
    name: "Green-grey cloth",
    seen: "Down at the water's edge something green-grey has come ashore and caught among the stones.",
    lore: "A bundle of green-grey cloth above the tide line, sodden and sanded, its sleeves wound round each other by the water: a suit like yours, come ashore without anyone in it. The collar has turned in.",
    folded: "You wring the sea out of the green-grey suit and fold it the way it should be done, sleeve over sleeve, the collar out flat. Folded properly it takes almost no room. The mask is not with it; that stayed with her, out on the water.",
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
// ------------------------------------------------------------------------------------------------ the suit, ashore
const LAST = SECOND_WAYFARER.sightings - 1;
// Is her suit owed to a shore: the trail done, its last sighting passed at sea, the suit not yet carried?
export function secondShoreDue(save) {
  const s = save?.lore?.second; return !!s && Array.isArray(s.trail) && !!s.trail[LAST] && secondDone(save) && Array.isArray(s.passed) && s.passed.includes(LAST) && !suitCarried(save);
}
// The offsets within `reach`, nearest first (ties left to the roll): built once, bounded.
const SHORE_RING = (() => { const R = H.shore.reach, out = []; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const d = dx * dx + dy * dy; if (d && d <= R * R) out.push({ dx, dy, d }); } return out.sort((a, b) => a.d - b.d); })();
// Chooses the shore (once; kept in save.lore.second.shore): the nearest section to where her boat was seen that `barred(rx, ry)` does not
// rule out (the game: open sea, or ground that cannot be entered) and that has not been skipped. Returns it, or null (none in reach).
export function secondShoreChoose(save, barred = () => false) {
  if (!secondShoreDue(save)) return null; const s = save.lore.second, sea = s.trail[LAST];
  const sh = s.shore && typeof s.shore === "object" && !Array.isArray(s.shore) ? s.shore : (s.shore = { v: H.shore.version, skip: [] });
  if (Number.isInteger(sh.rx) && Number.isInteger(sh.ry)) return sh;
  const skip = new Set((Array.isArray(sh.skip) ? sh.skip : []).map((q) => `${q.rx},${q.ry}`)); let best = null, bk = 0;
  for (const o of SHORE_RING) {
    if (best && o.d > best.d) break;
    const rx = sea.rx + o.dx, ry = sea.ry + o.dy; if (skip.has(`${rx},${ry}`) || barred(rx, ry)) continue;
    const k = hashSeed(`${save.seed}:second-shore:v1:${rx},${ry}`); if (!best || k < bk) { best = { d: o.d, rx, ry }; bk = k; }
  }
  if (!best) return null;
  sh.rx = best.rx; sh.ry = best.ry; delete sh.x; delete sh.y; return sh;
}
// Coming into a section on the overworld: chooses the shore if it is not yet chosen, and if this is it, lays her suit there. Returns
// { object, first } (`first` the first time it is laid, its spot pinned), or null. `barred` as for secondShoreChoose.
export function laySecondShoreSuit(map, save, rx, ry, barred) {
  if (!map?.tiles?.length || !secondShoreDue(save)) return null;
  const sh = secondShoreChoose(save, barred); if (!sh || sh.rx !== rx || sh.ry !== ry || map.objects?.some((o) => o.kind === H.shore.kind)) return null;
  let first = false;
  if (!Number.isInteger(sh.x) || !Number.isInteger(sh.y)) {
    const t = traceSpot(map, { rx, ry }, save.lore.second.trail[LAST]);
    if (!t) { sh.skip = [...(Array.isArray(sh.skip) ? sh.skip : []), { rx, ry }]; delete sh.rx; delete sh.ry; return null; } // no ground here after all: the next nearest
    sh.x = t.x; sh.y = t.y; first = true;
  }
  const object = { id: "second-shore-suit", kind: H.shore.kind, name: H.shore.name, x: sh.x, y: sh.y, state: "waiting", actions: ["inspect"], lore: H.shore.lore };
  (map.objects ||= []).push(object); return { object, first };
}

// Is the suit offered at this object: her body (the trail's last trace, read where it was laid, not passed at sea), the suit not yet
// carried?
export function secondSuitOffered(save, o) {
  if (o?.kind === H.shore.kind) return secondShoreDue(save); // or ashore, where she passed at sea
  const s = save?.lore?.second, last = SECOND_WAYFARER.sightings - 1;
  return o?.kind === "secondTrace" && o.index === last && o.state === "read" && secondDone(save) && !(Array.isArray(s?.passed) && s.passed.includes(last)) && !suitCarried(save);
}
// Folding it and taking it: save.lore.second.suit. Returns { ok, first, message }.
export function foldSecondSuit(save, o) {
  if (suitCarried(save) && (o?.kind === "secondTrace" || o?.kind === H.shore.kind)) return { ok: true, first: false, message: H.suit.already };
  if (!secondSuitOffered(save, o)) return { ok: false, first: false, message: "Nothing here to fold." };
  save.lore.second.suit = true;
  return { ok: true, first: true, message: o.kind === H.shore.kind ? H.shore.folded : H.suit.folded };
}
