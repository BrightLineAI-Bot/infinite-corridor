// The Watcher's arc, step 3: the gate (docs/narrative-bible.md section 9, "The gate: the quest begins"; Tim, 2026-12-08).
//
// The quest begins when all three hold: the Wayfarer stands at least `reach` sections out in a straight line, has felled
// `listeners` Listeners, and holds the Uncut Key. A hushed traveller (a traveller or a reciter, not the Elders, the wandering
// cartographer, a named person or a warden) spoken to out there then says the eye is "kept, out there", and the scene Kept, Out
// There plays (watcher-arc.ts beat `kept`). The compass takes up the quest (`{ kind: "quest", id: "watcher" }`).
// A Wayfarer past `reach` who holds no key is handed the blank by the first such traveller ("A key nobody cut. Take it. It's no
// use to me."), so no one is shut out for lacking witnesses. Before `reach`, once, a traveller holding the key hears of "the ones who
// keep it" (the lead-in), from `leadIn` sections out.
//
// When the quest begins the save keeps, once and never re-rolled (save.watcher.target, .sites):
//   - the target: the eye, `eye.min` + up to `eye.span` sections out on the Queen's Lens's bearing (crown-finale.ts lensBearing,
//     the same hash key, so the Lens already turns to it), walked outward until the ground is unexplored (the far domains' way);
//   - one site for each threshold, each the nearest ground to a seeded point that is unexplored and may hold it:
//       lid    a section `out` sections beyond the Wayfarer, on their own bearing give or take `swing`: the Lidwardens' shrine,
//              where the nearer fire burned. A Watcher's Shrine is forced there (watcher.ts placeWatcherOverworld, as a waymark
//              guide's shrine host is), tended: its first sight writes one line and pins the section (atlas `lidVersion`,
//              `lidSite`). Built now.
//       eye    a castle corner (castles.ts grid) `back` sections short of the eye, its four sections all unexplored and a castle
//              able to stand there (castleFits: everything but the chance roll): the Lidwarden castle (step 5).
//       slash  a section `back` short of the eye (step 6).
//       tools  a section `back` short of the eye, the last before it (step 6).
//     The eye, slash and tools sites hold nothing yet and are not pinned on the Atlas; the step that builds one lays it only where its
//     ground is still unexplored then (a site seen in the meantime moves once to the nearest unexplored ground and is pinned there).
// Generation is touched only in the lid site's section, only on its first sight after the quest began (and on every visit after,
// by its pin); no other section, and no journey without the quest, changes.
// Pure rules: no DOM, nothing per frame. The game passes the predicates that need its world state (game.ts beginWatcherQuest).
import { hashSeed } from "./random.js?v=r1556-560330006cdc";
import { lensBearing } from "./crown-finale.js?v=r1556-560330006cdc";
import { hushedSpeaker } from "./lore.js?v=r1556-560330006cdc";
import { WATCHER_ARC, WATCHER_THRESHOLDS, ensureWatcher, watcherKeyHeld, watcherBeat, giveUncutKey, watcherReopenedCount, watcherEyeTarget } from "./watcher-arc.js?v=r1556-560330006cdc";
import { WATCHER_DEPTH, watcherDepthShut, watcherDepthNeeded } from "./watcher-depth.js?v=r1556-560330006cdc"; // the Watcher fought again at a greater depth (Tim, 2026-12-30)

export const WATCHER_GATE = Object.freeze({
  version: 1,      // the atlas pin (`lidVersion`) on a Lidwarden site's section first seen with its content
  reach: 1000,     // straight-line sections out where the gate stands (and where the blank is given)
  listeners: 3,    // Listeners felled (save.farArray.listeners)
  leadIn: 800,     // from here to `reach`, once, the lead-in line
  eye: Object.freeze({ min: 1400, span: 300, step: 3, tries: 64 }), // the target: on the Lens's bearing; walked out `step` at a time
  sites: Object.freeze({
    lid: Object.freeze({ kind: "section", from: "here", out: [20, 40], swing: .12 }),
    eye: Object.freeze({ kind: "castle", from: "target", back: [220, 300], swing: .03 }),
    slash: Object.freeze({ kind: "section", from: "target", back: [120, 180], swing: .03 }),
    tools: Object.freeze({ kind: "section", from: "target", back: [40, 80], swing: .02 }),
  }),
  search: 12,      // rings (sections, or castle corners) searched round a site's point for ground that may hold it
  follow: Object.freeze({ kind: "quest", id: "watcher", name: "Kept, Out There" }),
  text: Object.freeze({
    give: "A key nobody cut. Take it. It's no use to me.",
    given: "Past a thousand sections a traveller pressed it into your hand and closed your fingers over it, and would not say where it came from.",
    kept: "You'll be going out to it, then. It's kept, out there. Watch the ridges after dark.",
    leadIn: "Out past the thousand there are ones who keep it. Don't ask me keep what. They never let the fire go out.",
    lid: "In the shrine's bowl someone has kept a fire. The ash is still warm. Whoever tends it brushed out their footprints when they went.",
    notice: "KEPT, OUT THERE",
    lead: "A fire on a far ridge, and farther off another answering it. The nearer burned here.",
    leadSeen: "Someone keeps a fire in the shrine here, and brushes out their tracks. The other fire was farther out.",
    leadEye: "The line of fires runs on toward the eye. Somewhere along it they keep more than fires.", // step 4: after the Lid
    leadSlash: "Out past their castle the land is folded shut. Walking will not take you over the crease; something that folds the way might.", // step 6: after the Eye
    leadTools: "Beyond the crease the ground goes thin. Somewhere along the line it is thin enough to go through.", // step 6: after the Slash
    leadTarget: "Nothing keeps it now. It lies out along the line, close.", // step 6: after the Tools
    leadAgain: "It is open again, farther out. The fires run out to it.", // step 10: a reopened eye (watcher-reopen.ts)
  }),
});
const G = WATCHER_GATE;
const LEAD_IN_ID = "watcher-lead-in", LID_ID = "watcher-site:lid";
const unit = (seed, k) => (hashSeed(`${seed}:watcher:gate:v${G.version}:${k}`) % 100003) / 100003;
const int = Number.isInteger;
export const watcherOut = (rx, ry) => Math.hypot(rx, ry);
export const watcherBegun = (save) => save?.watcher?.begun === true;
const listenersFelled = (save) => Number(save?.farArray?.listeners) || 0;
const journalHas = (save, id) => Array.isArray(save?.narrative?.journal) && save.narrative.journal.some((j) => j?.recordId === id);
const writeLine = (save, recordId, text) => { const journal = (save.narrative.journal ||= []); if (journal.some((j) => j?.recordId === recordId)) return false; journal.push({ recordId, instanceKey: `record:${recordId}`, title: WATCHER_ARC.heading, text, provenance: "original" }); return true; };

// Does the gate stand for this journey here (the three conditions)? Read only.
export function watcherGateOpen(save, rx, ry) {
  return !watcherBegun(save) && watcherOut(rx, ry) >= G.reach && listenersFelled(save) >= G.listeners && watcherKeyHeld(save);
}
// Who may say it: a traveller or a reciter that could hush (lore.ts hushedSpeaker), never a warden.
const gateSpeaker = (o) => { const r = hushedSpeaker(o); return (r === "traveler" || r === "reciter") && !o.guard; };
const said = (o, line) => (o.reciter ? `${o.name} breaks off, and says more quietly: “${line}”` : `${o.name}${o.role ? ` (${o.role})` : ""}, lowering their voice: “${line}”`);

// Speaking to `o` on the overworld at (rx, ry): what the arc has them say instead of their usual words, or null. `begin` is the
// game's beginWatcherQuest (it chooses the sites with the world's predicates). Each speaker speaks for the arc at most once
// (they are marked hushed, as lore.ts hushedSpeech marks them). Returns { kind: "given" | "kept" | "leadIn", message }.
export function watcherGateSpeech(save, o, rx, ry, begin) {
  if (!save?.narrative || !gateSpeaker(o) || watcherBegun(save)) return null;
  const out = watcherOut(rx, ry);
  if (out >= G.reach && !watcherKeyHeld(save)) {
    if (!giveUncutKey(save, G.text.given)) return null;
    o.hushed = true; return { kind: "given", message: said(o, G.text.give) };
  }
  if (watcherGateOpen(save, rx, ry)) {
    if (!begin()) return null;
    o.hushed = true; return { kind: "kept", message: said(o, G.text.kept) };
  }
  if (out >= G.leadIn && out < G.reach && watcherKeyHeld(save) && !journalHas(save, LEAD_IN_ID)) {
    writeLine(save, LEAD_IN_ID, `A traveller, ${G.leadIn} sections out and more: “${G.text.leadIn}”`);
    o.hushed = true; return { kind: "leadIn", message: said(o, G.text.leadIn) };
  }
  return null;
}

// The target: the eye's section, on the Lens's bearing, the first unexplored one walking out from its seeded distance.
export function watcherTarget(save, explored) {
  const a = lensBearing(save.seed), d0 = G.eye.min + unit(save.seed, "eye") * G.eye.span;
  let first = null;
  for (let k = 0; k < G.eye.tries; k++) {
    const d = d0 + k * G.eye.step, rx = Math.round(Math.cos(a) * d), ry = Math.round(Math.sin(a) * d);
    first ||= { rx, ry }; if (!explored(rx, ry)) return { rx, ry };
  }
  return first;
}
// A site's seeded point: on its bearing, at its distance (from the Wayfarer, or back from the target along the Lens's bearing).
function sitePoint(save, t, here, target) {
  const S = G.sites[t], u = (k) => unit(save.seed, `${t}:${k}`);
  if (S.from === "here") { const a = Math.atan2(here.ry, here.rx) + (u("swing") * 2 - 1) * S.swing, d = watcherOut(here.rx, here.ry) + S.out[0] + u("d") * (S.out[1] - S.out[0]); return { x: Math.cos(a) * d, y: Math.sin(a) * d }; }
  const a = lensBearing(save.seed) + (u("swing") * 2 - 1) * S.swing, d = watcherOut(target.rx, target.ry) - (S.back[0] + u("d") * (S.back[1] - S.back[0]));
  return { x: Math.cos(a) * d, y: Math.sin(a) * d };
}
// Cells round (cx, cy) ring by ring out to `rings` (Chebyshev), each ring nearest first, ties north then west: a fixed order.
function* rings(cx, cy, n, px, py, step = 1) {
  for (let r = 0; r <= n; r++) {
    const ring = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push({ x: cx + dx * step, y: cy + dy * step });
    ring.sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py) || a.y - b.y || a.x - b.x);
    yield* ring;
  }
}
export const castleQuarters = (X, Y) => [{ rx: X - 1, ry: Y - 1 }, { rx: X, ry: Y - 1 }, { rx: X - 1, ry: Y }, { rx: X, ry: Y }];
// The sections a stored site covers (a castle's four, else its one).
export const siteSections = (t, s) => (t === "eye" ? castleQuarters(s.X, s.Y) : [{ rx: s.rx, ry: s.ry }]);

// Choose the target and the four sites (pure; deterministic for the save, the Wayfarer's section and the predicates).
//   explored(rx, ry)   the section has been seen (atlas or explored)
//   section(rx, ry)    a section site may stand there (no town, hamlet, Pentagon, open sea, far domain's heart, the Calcine)
//   corner(X, Y)       a Lidwarden castle may stand on that corner (castles.ts castleFits, the four sections new ground)
// Each site is the first in ring order round its point that is unexplored, allowed and clear of the sites already chosen and of
// the target; failing that within `search` rings, the first unexplored one (never explored ground).
export function chooseWatcherSites(save, here, { explored, section, corner }) {
  const target = watcherTarget(save, explored), taken = new Set([`${target.rx},${target.ry}`]), sites = {};
  const free = (list) => list.every((q) => !taken.has(`${q.rx},${q.ry}`) && !explored(q.rx, q.ry));
  for (const t of WATCHER_THRESHOLDS) {
    const p = sitePoint(save, t, here, target); let pick = null, loose = null;
    if (G.sites[t].kind === "castle") {
      const E = 3, cx = Math.round(p.x / E) * E, cy = Math.round(p.y / E) * E;
      for (const c of rings(cx, cy, G.search, p.x, p.y, E)) { const q = castleQuarters(c.x, c.y); if (!free(q)) continue; loose ||= { X: c.x, Y: c.y }; if (corner(c.x, c.y)) { pick = { X: c.x, Y: c.y }; break; } }
    } else {
      for (const c of rings(Math.round(p.x), Math.round(p.y), G.search, p.x, p.y)) { const q = [{ rx: c.x, ry: c.y }]; if (!free(q)) continue; loose ||= { rx: c.x, ry: c.y }; if (section(c.x, c.y)) { pick = { rx: c.x, ry: c.y }; break; } }
    }
    sites[t] = pick || loose;
    if (!sites[t]) return null; // every section within reach explored: not possible at these distances, but never pick seen ground
    for (const q of siteSections(t, sites[t])) taken.add(`${q.rx},${q.ry}`);
  }
  return { target, sites };
}
// The quest begins (the game calls this through beginWatcherQuest once the sites are chosen): writes begun, the target and the
// sites, plays Kept, Out There. True when it began now.
export function beginWatcher(save, chosen) {
  if (!chosen || watcherBegun(save) || !watcherKeyHeld(save)) return false;
  const w = ensureWatcher(save); w.begun = true; w.target = { ...chosen.target }; w.sites = Object.fromEntries(WATCHER_THRESHOLDS.map((t) => [t, { ...chosen.sites[t] }]));
  watcherBeat(save, "kept");
  return true;
}
// The Lidwarden site whose content stands in (rx, ry) now, or null: only after the quest began, only the sites built so far (the
// lid). The game asks this only for ground not seen before; seen ground keeps its pin (atlas lidSite).
// Step 5 (watcher-eye.ts): the eye's castle, once its site is laid (pinned `v`, never before).
export const WATCHER_BUILT_SITES = Object.freeze(["lid", "eye"]);
export function watcherSiteAt(save, rx, ry) {
  if (!watcherBegun(save)) return null;
  for (const t of WATCHER_BUILT_SITES) { const s = save.watcher.sites?.[t]; if (t === "eye" && !(Number(s?.v) >= 1)) continue; if (s && siteSections(t, s).some((q) => q.rx === rx && q.ry === ry)) return t; }
  return null;
}
// The lid site seen (its section pinned lidSite "lid"): one line under The Watcher, once. True the first time.
export function watcherLidSeen(save) { return !!save?.narrative && watcherBegun(save) && writeLine(save, LID_ID, G.text.lid); }
export const watcherLidFound = (save) => journalHas(save, LID_ID);

// Where the compass leads (atlas-view.ts compassFollowTarget, `{ kind: "quest", id: "watcher" }`): the lid site while the quest is
// begun and its Lid not passed; then (step 4, watcher-lid.ts) the eye site, the castle corner's south-east quarter, until the Eye
// is passed (step 5); then (step 6) the slash site until the Slash is passed (watcher-slash.ts), the tools site until the Tools are
// (watcher-tools.ts), and then the eye itself, the target; null otherwise. The way lists are written here, not imported, so this
// module stays below the threshold modules (each a way's table: WATCHER_LID, WATCHER_EYE, WATCHER_SLASH, WATCHER_TOOLS .ways).
const wayOf = (save, t, list) => { const w = save?.watcher?.ways?.[t]; return typeof w === "string" && list.includes(w) ? w : null; };
const lidWay = (save) => wayOf(save, "lid", ["crypt", "tunnel", "keep", "lens"]);
const eyeWay = (save) => wayOf(save, "eye", ["sewer", "window", "key"]); // step 5 (watcher-eye.ts)
const slashWay = (save) => wayOf(save, "slash", ["dais", "refold", "seam"]); // step 6 (watcher-slash.ts)
const toolsWay = (save) => wayOf(save, "tools", ["dig", "skiff", "annex"]); // step 6 (watcher-tools.ts)
const sec = (s) => (s && int(s.rx) && int(s.ry) ? { rx: s.rx, ry: s.ry } : null);
// Step 7 (watcher-fight.ts): once the Watcher has been felled the quest is done, and the compass rests; step 10 (watcher-reopen.ts): while
// a reopened eye stands open, it leads straight to it.
// A reopened eye stands (step 10), or a re-fight's moved eye (watcher-depth.ts, watcher-reopen.ts).
const reopenedOpen = (save) => { const k = watcherReopenedCount(save), n = Number(save.watcher.felled) || 0; return k > 0 && n === k && !!toolsWay(save); };
export function watcherQuestTarget(save) {
  if (watcherBegun(save) && reopenedOpen(save)) return sec(watcherEyeTarget(save));
  if (!watcherBegun(save) || (Number(save.watcher.felled) || 0) > 0) return null; const S = save.watcher.sites || {};
  if (!lidWay(save)) return sec(S.lid);
  if (!eyeWay(save)) { const e = S.eye; return e && int(e.X) && int(e.Y) ? { rx: e.X, ry: e.Y } : null; }
  if (!slashWay(save)) return sec(S.slash);
  if (!toolsWay(save)) return sec(S.tools);
  return sec(save.watcher.target);
}
// The Journal's Leads entry, or null.
export function watcherLead(save) {
  const at = watcherQuestTarget(save); if (!at) return null;
  const T = G.text, detail = reopenedOpen(save) && watcherDepthShut(save) ? WATCHER_DEPTH.text.lead(watcherDepthNeeded(save)) : reopenedOpen(save) ? T.leadAgain : toolsWay(save) ? T.leadTarget : slashWay(save) ? T.leadTools : eyeWay(save) ? T.leadSlash : lidWay(save) ? T.leadEye : watcherLidFound(save) ? T.leadSeen : T.lead;
  return { title: G.follow.name, detail, at, follow: { ...G.follow } };
}
// What the compass cache keys on (main.ts navigationTargets).
export const watcherFollowKey = (save) => { const t = watcherQuestTarget(save); return t ? `${t.rx},${t.ry}:${watcherReopenedCount(save)}:${watcherLidFound(save) ? 1 : 0}:${lidWay(save) || ""}:${eyeWay(save) || ""}:${slashWay(save) || ""}:${toolsWay(save) || ""}${watcherReopenedCount(save) ? `:${Number(save.watcher.felled) || 0}:${watcherDepthShut(save) ? 1 : 0}` : ""}` : ""; };
