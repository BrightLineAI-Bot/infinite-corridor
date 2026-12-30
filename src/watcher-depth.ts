// The Watcher fought again at a greater depth (Tim, 2026-12-30: "after you kill the watcher, if you want to kill him again, you have
// to at least raise the immersion level by one. So each time you want to kill him, you have to raise the immersion level").
//
// THE RULE: every eye after the first opens only to a Wayfarer whose Immersion (immersion.ts immersionLevel) is deeper than the depth
// the last eye fell at. The reopening (watcher-reopen.ts, WATCHER_ARC.reopen.at 2500 and 4000) still says WHERE the next eye stands;
// the depth says WHETHER it is open. So:
//   - eye 1 stands where the Lens points (no depth asked);
//   - eyes 2 and 3 stand at the reopenings, farther out, each shut until Immersion is raised past the depth the last fell at;
//   - from eye 4 on, the eye stays where the last reopening put it and opens again at each deeper Immersion (a new arena id, `n` the
//     count felled, so each its own fraying). Immersion's top (immersion.ts IMMERSION.costs) bounds how many there can ever be.
// A felling records the depth it fell at (`watcher.depths`, one whole level per felling, beside `at`). A felling from before this
// rule has no depth recorded and asks none: a journey under way is never shut out of an eye it could reach before.
//
// Save (additive, schema 14; watcher-arc.ts ensureWatcher): save.watcher.depths [whole levels], only when present, cut to `felled`.
// Pure rules: no DOM, nothing per frame.
import { immersionLevel, roman, immersionName } from "./immersion.ts";
import { watcherFellings } from "./stages.ts";
import { watcherReopenedCount, WATCHER_ARC } from "./watcher-arc.ts";
import { toolsPassed } from "./watcher-tools.ts";

export const WATCHER_DEPTH = Object.freeze({
  text: Object.freeze({
    notice: "THE EYE IS SHUT",
    detail: (n) => `It opens again at Immersion ${roman(n)} · ${immersionName(n)} or deeper`,
    shut: (n) => `The eye is here, and shut. It last fell to you at a shallower depth than it will open to now: meet the Corridor at Immersion ${roman(n)} or deeper, and it opens.`,
    lead: (n) => `It is shut until you meet the Corridor deeper: Immersion ${roman(n)} or more.`,
  }),
});
const reopenings = () => WATCHER_ARC.reopen.at.length;
// An eye stands to be fought (open or shut by depth): the quest's thresholds passed and, for every eye felled, the next one settled
// (the reopenings), or every reopening used and the last eye standing again where it was.
export function watcherEyeStands(save) {
  if (save?.watcher?.begun !== true || !toolsPassed(save)) return false;
  const n = watcherFellings(save), k = watcherReopenedCount(save);
  return n === k || (k >= reopenings() && n > k);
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
