// The Watcher's arc, step 10: the eye reopening (docs/narrative-bible.md section 9, "After either ending"; Tim, 2026-12-08).
//
// After an ending (the Lid or the gate) the eye opens again farther out, at `at[0]` and then `at[1]` sections (WATCHER_ARC.reopen),
// each time on unexplored ground, with new Lidwarden sites, one stage higher. It is settled once, when the Wayfarer wakes at the
// Refuge (game.ts watcherWake; or on the next section loaded, for a journey that ended before this step), and never re-rolled:
//   the eye    on the Queen's Lens's bearing (the same as the first eye's: the Lens still turns to it), `at[k]` + up to `span` out,
//              walked outward `step` at a time until the ground is unexplored (watcher-gate.ts watcherTarget's way);
//   the sites  `keeps` points short of the eye on the same bearing (`back`, give or take `swing`), each the nearest unexplored section
//              that may hold a Lidwarden site (the game's predicate: watcher-gate.ts chooseWatcherSites' `section`). Each holds a
//              tended shrine, forced as the first lid site's is (a Watcher's Shrine with a fire kept in its bowl; pinned `lidSite:
//              "tended"`; its first sight writes one line, the ash colder now; no Dig: that was the first eye's way), and beside it a
//              watch-keep stands up (watcher-lid.ts: the compact tower, night over it, a fire on its crown, a fire-keeper at its door)
//              in the first section within `ring` of it (never on it) first seen while this eye is open where a keep fits (about one far
//              section in three, fewer in some lands), pinned as the first watch-keep is (`lidSite: "keep"`) and kept in the record
//              (`keeps`). From its crown the fires run out to the eye (watcher-lid.ts wayToEye reads the eye open now).
// No threshold is passed again: they were passed once, and the Lidwardens failed. The eye is entered as the first was, walking into
// its section (watcher-fight.ts watcherEyeAt), into an arena laid from its own id with the eye's count (`n`); the Watcher there is
// one stage higher (`stage`: its health and its blows, per reopening). The compass and the Leads follow it (watcher-gate.ts
// watcherQuestTarget). Each reopening writes one line under The Watcher. After the last, the eye stays shut.
//
// Generation changes only in a reopened eye's site and keep sections, first seen with them (swept). Save (additive, schema 14; watcher-arc.ts
// ensureWatcher): save.watcher.reopened = [{ at, target: { rx, ry }, sites: [{ rx, ry }], keeps: [{ rx, ry } | null] }]. Pure rules:
// no DOM, nothing per frame.
import { hashSeed } from "./random.js?v=r1554-8045d416e34a";
import { lensBearing } from "./crown-finale.js?v=r1554-8045d416e34a";
import { WATCHER_ARC, ensureWatcher, watcherReopenedCount, watcherEyeTarget } from "./watcher-arc.js?v=r1554-8045d416e34a";
import { watcherFellings } from "./stages.js?v=r1554-8045d416e34a";
import { toolsPassed } from "./watcher-tools.js?v=r1554-8045d416e34a";
import { WATCHER_DEPTH, watcherLastDepth } from "./watcher-depth.js?v=r1554-8045d416e34a"; // a re-fight's eye, moved (Tim, 2026-12-30)
import { immersionLevel } from "./immersion.js?v=r1554-8045d416e34a";

const f = Object.freeze;
export const WATCHER_REOPEN = f({
  version: 1,
  span: 300, step: 3, tries: 64, // the eye: `at` + up to `span`, walked out `step` at a time
  keeps: f([f({ back: f([180, 260]), swing: .03 }), f({ back: f([40, 90]), swing: .02 })]), // the Lidwarden sites, back from the eye
  search: 12, ring: 3,
  text: f({
    lines: f([
      "Far out past where it was, the fires are lit again, one beyond another, in a line. Somewhere at the end of it something has opened.",
      "Farther out still, the fires again. They burn lower now, and closer together, as if there were fewer left to keep them.",
    ]),
    notice: "THE EYE OPENS AGAIN",
    detail: "farther out · Journal → Quests → Main arcs",
    lead: "It is open again, farther out. The fires run out to it.",
    tended: "Another shrine where someone has kept a fire. The ash here is colder, and whoever tends it did not brush out their footprints.",
  }),
});
const R = WATCHER_REOPEN;
const unit = (seed, k) => (hashSeed(`${seed}:watcher:reopen:v${R.version}:${k}`) % 100003) / 100003;
const journalHas = (save, id) => Array.isArray(save?.narrative?.journal) && save.narrative.journal.some((j) => j?.recordId === id);
const LINE = "watcher-reopen:";

// Is a reopening due: the quest's thresholds passed, an eye ended for every eye opened so far, and another still to open? Past the
// two reopenings (WATCHER_ARC.reopen.at), a re-fight's eye is due only once Immersion is deeper than the last eye fell at (Tim,
// 2026-12-30; watcher-depth.ts): it is settled then, beyond the farthest she has walked, so each re-fight is another journey out.
export function watcherReopenDue(save) {
  if (save?.watcher?.begun !== true || !toolsPassed(save)) return false;
  const k = watcherReopenedCount(save), n = watcherFellings(save); if (!(n > k)) return false;
  return k < WATCHER_ARC.reopen.at.length || (k < WATCHER_ARC.reopen.at.length + WATCHER_DEPTH.refights && immersionLevel(save) > watcherLastDepth(save));
}
// Is reopening `k` a re-fight's moved eye (past the reopenings)?
export const reopenIsRefight = (k) => k >= WATCHER_ARC.reopen.at.length;
// The eye's section for reopening `k` (0-based): on the Lens's bearing, the first unexplored walking out from its seeded distance.
// A re-fight's eye (k past the reopenings) stands `move.min` + up to `move.span` beyond `far`, the farthest she has walked.
export function reopenTarget(save, k, explored, far = 0) {
  const M = WATCHER_DEPTH.move, a = lensBearing(save.seed), d0 = reopenIsRefight(k) ? Math.max(0, Number(far) || 0) + M.min + unit(save.seed, `${k}:eye`) * M.span : WATCHER_ARC.reopen.at[k] + unit(save.seed, `${k}:eye`) * R.span;
  let first = null;
  for (let i = 0; i < R.tries; i++) { const d = d0 + i * R.step, rx = Math.round(Math.cos(a) * d), ry = Math.round(Math.sin(a) * d); first ||= { rx, ry }; if (!explored(rx, ry)) return { rx, ry }; }
  return first;
}
// Ring order round (cx, cy), nearest first, ties north then west (watcher-gate.ts rings).
function* rings(cx, cy, n, px, py) {
  for (let r = 0; r <= n; r++) {
    const ring = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push({ x: cx + dx, y: cy + dy });
    ring.sort((a, b) => ((a.x - px) ** 2 + (a.y - py) ** 2) - ((b.x - px) ** 2 + (b.y - py) ** 2) || a.y - b.y || a.x - b.x);
    yield* ring;
  }
}
// Choose reopening `k`: the eye and its sites (pure; the game passes `explored` and `section` as for the first eye's sites).
export function chooseReopen(save, k, { explored, section, far = 0 }) {
  const target = reopenTarget(save, k, explored, far), out = Math.sqrt(target.rx * target.rx + target.ry * target.ry), taken = new Set([`${target.rx},${target.ry}`]), sites = [];
  R.keeps.forEach((S, j) => {
    const u = (q) => unit(save.seed, `${k}:keep${j}:${q}`), a = lensBearing(save.seed) + (u("swing") * 2 - 1) * S.swing, d = out - (S.back[0] + u("d") * (S.back[1] - S.back[0]));
    const px = Math.cos(a) * d, py = Math.sin(a) * d; let pick = null, loose = null;
    for (const c of rings(Math.round(px), Math.round(py), R.search, px, py)) { const key = `${c.x},${c.y}`; if (taken.has(key) || explored(c.x, c.y)) continue; loose ||= { rx: c.x, ry: c.y }; if (section(c.x, c.y)) { pick = { rx: c.x, ry: c.y }; break; } }
    const s = pick || loose; if (s) { sites.push(s); taken.add(`${s.rx},${s.ry}`); }
  });
  return { at: reopenIsRefight(k) ? Math.round(out) : WATCHER_ARC.reopen.at[k], target, sites, keeps: sites.map(() => null) };
}
// The reopening settled (the game calls this with its predicates when watcherReopenDue): kept, its line written. Returns the record
// when it opened now, else null.
export function settleReopen(save, predicates) {
  if (!watcherReopenDue(save)) return null;
  const k = watcherReopenedCount(save), r = chooseReopen(save, k, predicates), w = ensureWatcher(save);
  w.reopened = [...(Array.isArray(w.reopened) ? w.reopened.slice(0, k) : []), r];
  const id = `${LINE}${k + 1}`; if (save.narrative && !journalHas(save, id)) (save.narrative.journal ||= []).push({ recordId: id, instanceKey: `record:${id}`, title: WATCHER_ARC.heading, text: reopenIsRefight(k) ? WATCHER_DEPTH.text.again : R.text.lines[k] || R.text.lines[R.text.lines.length - 1], provenance: "original" });
  return r;
}
// The reopening open now (an eye standing open that is not the first), or null.
export function openReopening(save) {
  const k = watcherReopenedCount(save); if (!k || watcherFellings(save) !== k || save?.watcher?.begun !== true) return null;
  return save.watcher.reopened[k - 1];
}
// May a watch-keep stand up in (rx, ry), a section first seen now? While a reopened eye is open, within `ring` of one of its sites
// whose keep has not stood up yet (never on the eye, nor on another site). Returns that site's index, or -1.
export function reopenKeepSite(save, rx, ry) {
  const r = openReopening(save); if (!r) return -1;
  if (r.target.rx === rx && r.target.ry === ry) return -1;
  if (r.sites.some((s) => s.rx === rx && s.ry === ry)) return -1;
  for (let j = 0; j < r.sites.length; j++) { if (r.keeps[j]) continue; const s = r.sites[j], d = Math.max(Math.abs(rx - s.rx), Math.abs(ry - s.ry)); if (d >= 1 && d <= R.ring) return j; }
  return -1;
}
// Is (rx, ry) a reopened eye's tended shrine, first seen now (while that eye is open)? Seen ground keeps its pin (`lidSite: "tended"`).
export function reopenShrineAt(save, rx, ry) { const r = openReopening(save); return !!r && r.sites.some((s) => s.rx === rx && s.ry === ry); }
// The first tended shrine seen: one line under The Watcher. True the first time.
export function reopenShrineSeen(save) {
  const id = `${LINE}tended`; if (!save?.narrative || journalHas(save, id)) return false;
  (save.narrative.journal ||= []).push({ recordId: id, instanceKey: `record:${id}`, title: WATCHER_ARC.heading, text: R.text.tended, provenance: "original" }); return true;
}
// The keep stood up there: kept once (`keeps[j]`), never moved.
export function noteReopenKeep(save, j, rx, ry) {
  const r = openReopening(save); if (!r || !(j >= 0 && j < r.sites.length) || r.keeps[j]) return false;
  r.keeps[j] = { rx, ry }; return true;
}
// The Leads' words while a reopened eye is open.
export const reopenLead = (save) => (openReopening(save) ? R.text.lead : null);
// How much harder the Watcher at eye `n` is (0: the first): one stage a reopening (WATCHER_ARC.reopen.stage).
export function reopenScale(n) { const S = WATCHER_ARC.reopen.stage, k = Math.max(0, Math.floor(Number(n) || 0)); return { health: 1 + S.health * k, damage: 1 + S.damage * k }; }
export { watcherEyeTarget };
