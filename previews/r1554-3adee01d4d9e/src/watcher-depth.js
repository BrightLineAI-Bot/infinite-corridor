// The Watcher fought again at a greater depth (Tim, 2026-12-30: "after you kill the watcher, if you want to kill him again, you have
// to at least raise the immersion level by one. So each time you want to kill him, you have to raise the immersion level").
//
// THE RULE: every eye after the first opens only to a Wayfarer whose Immersion (immersion.ts immersionLevel) is deeper than the depth
// the last eye fell at. The reopening (watcher-reopen.ts, WATCHER_ARC.reopen.at 2500 and 4000) still says WHERE the next eye stands;
// the depth says WHETHER it is open. So:
//   - eye 1 stands where the Lens points (no depth asked);
//   - eyes 2 and 3 stand at the reopenings, farther out, each shut until Immersion is raised past the depth the last fell at;
//   - from eye 4 on (a re-fight), each eye is settled only once Immersion is deeper than the last fell at, and it moves: on unexplored
//     ground along the Lens's bearing, `move` beyond the farthest she has walked (watcher-reopen.ts), with its own tended shrines and
//     watch-keeps (Tim, 2026-12-30). Immersion's top (immersion.ts IMMERSION.costs) bounds how many there can ever be.
// A felling records the depth it fell at (`watcher.depths`, one whole level per felling, beside `at`). A felling from before this
// rule has no depth recorded and asks none: a journey under way is never shut out of an eye it could reach before.
//
// Save (additive, schema 14; watcher-arc.ts ensureWatcher): save.watcher.depths [whole levels], only when present, cut to `felled`.
// Pure rules: no DOM, nothing per frame.
import { immersionLevel, roman, immersionName } from "./immersion.js?v=r1554-3adee01d4d9e";
import { watcherFellings } from "./stages.js?v=r1554-3adee01d4d9e";
import { watcherReopenedCount } from "./watcher-arc.js?v=r1554-3adee01d4d9e";
import { toolsPassed } from "./watcher-tools.js?v=r1554-3adee01d4d9e";

export const WATCHER_DEPTH = Object.freeze({
  // What a felling pays (Tim, 2026-12-30: "we shouldn't be able to stack a bunch of boons by repeated kills... turn the boons down"):
  // the first eye and the two reopened eyes (`full` fellings: 1 + WATCHER_ARC.reopen.at.length) pay a whole boon and the Watched stage,
  // as they always did. Every re-fight after them adds no stage, and its boon is a lesser one: `boonScale[i]` of the boon's strength for
  // the i-th re-fight, the last value for every one after. At Immersion's top (ten levels) that is at most eight re-fights, 2.35 boons'
  // worth in all, well under one full set of the six.
  full: 3,
  boonScale: Object.freeze([.5, .35, .25]),
  // Each re-fight's eye moves (Tim, 2026-12-30: "his arena should move if you want to defeat him again, so you still have to go on
  // another quest to get to him"): settled once, on unexplored ground along the Queen's Lens's bearing (watcher-reopen.ts, as the
  // reopened eyes), `min` + up to `span` sections beyond the farthest she has walked, with its own tended shrines and watch-keeps.
  move: Object.freeze({ min: 300, span: 200 }),
  refights: 10, // at most one moved eye a level of Immersion (immersion.ts IMMERSION.costs.length; a test keeps them equal)
  text: Object.freeze({
    notice: "THE EYE IS SHUT",
    detail: (n) => `It opens again at Immersion ${roman(n)} · ${immersionName(n)} or deeper`,
    shut: (n) => `The eye is here, and shut. It last fell to you at a shallower depth than it will open to now: meet the Corridor at Immersion ${roman(n)} or deeper, and it opens.`,
    lead: (n) => `It is shut until you meet the Corridor deeper: Immersion ${roman(n)} or more.`,
    again: "Out past everything you have walked, the fires are lit again. It has moved, the way a thing moves that is being looked for.",
    lesser: (k) => ` (a lesser boon: ${Math.round(k * 100)}% of its strength)`,
  }),
});
// An eye stands to be fought (open or shut by depth): the quest's thresholds passed and, for every eye felled, the next one settled
// (the reopenings), or every reopening used and the last eye standing again where it was.
// Each re-fight's eye is settled on its own (watcher-reopen.ts, moved), so an eye stands only while every felling has its next eye.
export function watcherEyeStands(save) {
  if (save?.watcher?.begun !== true || !toolsPassed(save)) return false;
  return watcherFellings(save) === watcherReopenedCount(save);
}
// The depth the eye last fell at, or -1 (none felled, or felled before depths were kept).
export function watcherLastDepth(save) {
  const n = watcherFellings(save), d = Array.isArray(save?.watcher?.depths) ? save.watcher.depths[n - 1] : undefined;
  return n > 0 && Number.isInteger(d) && d >= 0 ? d : -1;
}
// The Immersion the next eye opens to (0: any).
export const watcherDepthNeeded = (save) => watcherLastDepth(save) + 1;
// The eye stands but is shut until Immersion is raised.
export const watcherDepthShut = (save) => watcherEyeStands(save) && immersionLevel(save) < watcherDepthNeeded(save);
// The depth a felling records (watcher-fight.ts watcherFelled).
export const watcherDepthNow = (save) => immersionLevel(save);
// The strength of the boon chosen `i`-th (0-based, the order eyes fell in): whole for the first `full`, then `boonScale`.
export function watcherBoonScale(i) { const B = WATCHER_DEPTH.boonScale, r = Math.floor(Number(i) || 0) - WATCHER_DEPTH.full; return r < 0 ? 1 : B[Math.min(r, B.length - 1)]; }
// A boon's line at that strength (its numbers scaled; the Journal's offer and the boons kept).
export function watcherBoonLine(text, i) { const k = watcherBoonScale(i); return k === 1 ? text : String(text).replace(/\d+(\.\d+)?/, (n) => String(Math.round(Number(n) * k * 10) / 10)) + WATCHER_DEPTH.text.lesser(k); }
