// The Watcher's arc, step 6: the Slash (docs/narrative-bible.md section 9, "The four thresholds"; Tim, 2026-12-08).
//
// The Slash is the way folding. Out past the Lidwardens' castle the slash site (watcher-gate.ts sites.slash) lies folded shut: a
// Wayfarer who walks into its section comes out of it again where they went in, facing back, for as long as the Slash stands. No
// walk crosses it; a fold does. Once the Eye is passed (the thresholds come in order), any one of three folds the game already has
// carries the Wayfarer to the slash site instead of where it would have gone, and passing writes save.watcher.ways.slash, one line
// under The Watcher, the beat `slash` and that way's scene (The Slash):
//   dais    a pair of Watcher's daises (underlands.ts, release 301), both attuned: crossing between them steps off not on the other
//           dais but out on the slash site's open ground.
//   refold  a Watcher's tomb above ground folding the Wayfarer for the `refold.times`th time or more (watcher.ts WATCHER_REFOLD,
//           counted per tomb): its pocket crossing lets out on the slash site. ✦ Thread.
//   seam    a shelter's hidden Folded Seam (world.ts): its pocket crossing lets out on the slash site.
// Nothing is laid on the slash site and nothing is generated or rolled anew: the folds land on the section the save already holds
// (the bible: "The Slash folds go only to sections already saved"). The site is settled once, as the eye's is (watcher-eye.ts
// pinEyeSite): kept where it is unexplored, else moved once to the nearest unexplored ground that may hold a site, and pinned (`v`).
//
// Save (additive, schema 14; ensureWatcher keeps unknown fields): watcher.ways.slash, watcher.sites.slash.v (+ `from` when moved),
// session.activeDisplacement.slash (the way, while its pocket crossing is open). Pure rules: no DOM, nothing per frame.
import { ensureWatcher, watcherBeat, WATCHER_ARC } from "./watcher-arc.js?v=r1316-e5f3f9ebdb42";
import { eyePassed } from "./watcher-eye.js?v=r1316-e5f3f9ebdb42";

const f = Object.freeze;
export const WATCHER_SLASH = f({
  ways: f(["dais", "refold", "seam"]),
  // the ward that reveals a way as a rumour (the bible's ✦), and the rumour's words
  rumours: f({
    refold: f({ ward: "thread", title: "A shrine that will not let go",
      text: "They say a Watcher's shrine that has folded the same traveller six times stops setting them down where it always did. It carries them on, out along the line, past the place where the land is creased." }),
  }),
  site: f({ version: 1, relocate: 12 }),
  refold: f({ times: 6 }), // the fold from one tomb that carries on: the sixth (its first use counted)
  text: f({
    beat: "Out past their castle the land is folded shut, creased like a letter. No road crosses the crease. You were carried over it.",
    way: f({
      dais: "The two daises answered each other, and then something answered them both from somewhere that was not in the halls. You stepped off onto open ground under a sky you had not walked to.",
      refold: "The sixth time the shrine folded you, it did not let go where it always had. It carried you on, out along the line, and set you down past the crease.",
      seam: "The seam in the shelter's floor opened, and the crossing it folded you into let you out a long way on, past the crease in the land.",
    }),
    notice: "THE SLASH",
    sealed: "You walk on into it, and find yourself back at the edge you started from, facing the way you came, your own tracks in front of you.",
    arrive: "You come out of the fold onto ground nobody has walked. Behind you the land lies creased, the way a page does where it was folded.",
    dais: "The eye on the dais opens, and the halls fold, and keep folding.",
  }),
});
const S = WATCHER_SLASH, T = S.text, WAYS = new Set(S.ways);
export const isSlashWay = (w) => typeof w === "string" && WAYS.has(w);
const int = Number.isInteger;
const writeLine = (save, recordId, text) => { const journal = (save.narrative.journal ||= []); if (journal.some((j) => j?.recordId === recordId)) return false; journal.push({ recordId, instanceKey: `record:${recordId}`, title: WATCHER_ARC.heading, text, provenance: "original" }); return true; };
export const SLASH_WAY_ID = "watcher-way:slash";

// ------------------------------------------------------------------------------------------------ state (read only)
const begun = (save) => save?.watcher?.begun === true;
export const slashPassed = (save) => begun(save) && isSlashWay(save.watcher.ways?.slash);
// The Slash may be passed now: the Eye is passed and the Slash stands.
export const slashOpen = (save) => eyePassed(save) && !slashPassed(save);
export const slashWayTaken = (save) => (slashPassed(save) ? save.watcher.ways.slash : null);
// The slash site, once settled (pinned `v`), else null.
export function slashSite(save) { const s = begun(save) ? save.watcher.sites?.slash : null; return s && int(s.rx) && int(s.ry) && Number(s.v) >= 1 ? { rx: s.rx, ry: s.ry } : null; }
// Is (rx, ry) the slash site while it stands folded (walking into it turns the Wayfarer back)? From the quest's beginning until the
// Slash is passed, whichever thresholds come before.
export function slashSealed(save, rx, ry) { if (slashPassed(save)) return false; const s = slashSite(save); return !!s && s.rx === rx && s.ry === ry; }

// ------------------------------------------------------------------------------------------------ settling a section site, once
// `explored(rx, ry)`: seen; `ok(rx, ry)`: a site may stand there (watcher-gate.ts chooseWatcherSites' `section`). A site already
// pinned is kept. Otherwise kept where unexplored and allowed, else moved to the nearest such section within `relocate` rings
// (nearest first, ties north then west), clear of the target and every other site; failing that, the nearest unexplored one. Pins
// `v` (and `from` when moved). Shared by the slash and the tools (watcher-tools.ts). Returns the site.
export function pinSectionSite(save, t, version, relocate, explored, ok) {
  if (!begun(save)) return null; const w = save.watcher, e = w.sites?.[t]; if (!e || !int(e.rx) || !int(e.ry)) return null; if (Number(e.v) >= 1) return e;
  const taken = new Set([`${w.target?.rx},${w.target?.ry}`]);
  for (const [k, q] of Object.entries(w.sites)) { if (k === t || !q || typeof q !== "object") continue; if (k === "eye") { if (int(q.X) && int(q.Y)) for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) taken.add(`${q.X + dx},${q.Y + dy}`); } else if (int(q.rx) && int(q.ry)) taken.add(`${q.rx},${q.ry}`); }
  const free = (rx, ry) => !explored(rx, ry) && !taken.has(`${rx},${ry}`);
  let at = free(e.rx, e.ry) && ok(e.rx, e.ry) ? { rx: e.rx, ry: e.ry } : null, loose = null;
  for (let r = 1; !at && r <= relocate; r++) {
    const ring = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push({ rx: e.rx + dx, ry: e.ry + dy, d: dx * dx + dy * dy });
    ring.sort((a, b) => a.d - b.d || a.ry - b.ry || a.rx - b.rx);
    for (const c of ring) { if (!free(c.rx, c.ry)) continue; loose ||= c; if (ok(c.rx, c.ry)) { at = c; break; } }
  }
  at ||= loose || { rx: e.rx, ry: e.ry };
  const site = at.rx !== e.rx || at.ry !== e.ry ? { ...e, rx: at.rx, ry: at.ry, v: version, from: { rx: e.rx, ry: e.ry } } : { ...e, v: version };
  w.sites = { ...w.sites, [t]: site }; return site;
}
export const pinSlashSite = (save, explored, ok) => pinSectionSite(save, "slash", S.site.version, S.site.relocate, explored, ok);

// ------------------------------------------------------------------------------------------------ the folds
// Which way a fold is, if it may carry the Wayfarer over the Slash now: a dais crossing (`kind` "dais"), or a displacement from the
// open world (`kind` "displacement": a hidden Folded Seam, or a tomb's fold `fold` (0 its first use)). Null otherwise.
export function slashFoldWay(save, kind, { hidden = false, fold = 0 } = {}) {
  if (!slashOpen(save) || !slashSite(save)) return null;
  if (kind === "dais") return "dais";
  if (kind !== "displacement") return null;
  if (hidden) return "seam";
  return (Math.floor(Number(fold)) || 0) + 1 >= S.refold.times ? "refold" : null;
}
// The Slash passed by `way`: ways.slash, the way's line and the beat (its line and scene). Only while it is open. True the first time.
export function passWatcherSlash(save, way) {
  if (!save?.narrative || !isSlashWay(way) || !slashOpen(save)) return false;
  const w = ensureWatcher(save); w.ways = { ...(w.ways && typeof w.ways === "object" && !Array.isArray(w.ways) ? w.ways : {}), slash: way };
  writeLine(save, SLASH_WAY_ID, T.way[way]);
  watcherBeat(save, "slash");
  return true;
}
// Arriving on the slash site by a fold: { first, message }.
export function slashArrival(save, way) { const first = passWatcherSlash(save, way); return { first, message: first ? `${T.arrive} ${T.way[way]}` : T.arrive }; }

// ------------------------------------------------------------------------------------------------ the ward rumour
// While the Eye is passed and the Slash stands: the Thread tells the refold (kind `watcherWay`, leads.ts).
export function slashRumours(save) {
  if (!slashOpen(save)) return [];
  const wards = Array.isArray(save.watcher.wards) ? save.watcher.wards : [], out = [];
  for (const way of Object.keys(S.rumours)) { const R = S.rumours[way]; if (wards.includes(R.ward)) out.push({ id: `watcher-way:${way}`, kind: "watcherWay", way, text: R.text, name: R.title }); }
  return out;
}
export const slashRumourLive = (save, r) => !!r && Object.hasOwn(S.rumours, r.way) && slashOpen(save);
