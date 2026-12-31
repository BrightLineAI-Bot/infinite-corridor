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
// or reward changes, so no version is needed.
//
// Step 2, the Uncut Key (2026-12-14): a blank key that lies with the first witness piece the player takes (a bell rung, a link
// of the chain, a torn page, a sighting of the Second Wayfarer, a thread's relic, a Pentagon's reliquary), and six wards that are
// simply there afterwards, one as each witness journey ends (WATCHER_ARC.wards). Two more beats with scenes: five threads ended
// (Five Things on a Ring) and a Pentagon's reliquary opened (Inside the Lid); and one line for reading the Pentagon mural The Eye
// That Does Not Close. A journey from before takes the key with its next witness piece, or from the Watcher tab, and every ward
// its finished journeys have earned is there with it. Still nothing is generated, placed or rolled. Not built yet: the ward
// rumours (they point at threshold ways, steps 4 to 6), the beats drawn inside the pieces, the hushed traveller's blank (step 3).
//
// Save: save.watcher = { v, key: null | { from }, wards: [ward ids, in the order cut] } (additive, schema 14; ensureWatcher in
// freshSave and migrateSave; unknown fields kept). The beats read what is already kept (the Journal, save.farArray, save.lore,
// save.feats); the scenes use save.scenes (and its additive `waiting` list). Pure rules: no DOM, nothing per frame.
import { queueOrWaitScene, SCENE_DEFINITIONS } from "./scenes.js?v=r1557-6197d377ab1a";
import { bellsRung, BELLS } from "./bells.js?v=r1557-6197d377ab1a";
import { pagesFound } from "./torn-pages.js?v=r1557-6197d377ab1a";
import { READING_ORDER } from "./lore.js?v=r1557-6197d377ab1a";
import { secondDone, secondFound } from "./second-wayfarer.js?v=r1557-6197d377ab1a";
import { threadsDone, threadsStarted } from "./threads.js?v=r1557-6197d377ab1a";
import { THREAT_SIGIL, watcherFellings } from "./stages.js?v=r1557-6197d377ab1a";
import { MANTLE_SKIN, grantSkin, ownsSkin } from "./cosmetics.js?v=r1557-6197d377ab1a"; // step 10: the Watcher's Mantle, a story skin in the Wardrobe
import { hashSeed } from "./random.js?v=r1557-6197d377ab1a";
import { watcherBoonScale } from "./watcher-depth.js?v=r1557-6197d377ab1a"; // a re-fight's lesser boon (Tim, 2026-12-30)

// Step 10 (watcher-reopen.ts): how many times the eye has opened again (save.watcher.reopened), and the eye open (or last open) now:
// the last reopened eye's section, else the first (save.watcher.target).
export const watcherReopenedCount = (save) => (Array.isArray(save?.watcher?.reopened) ? Math.min(save.watcher.reopened.length, WATCHER_REOPEN_MAX) : 0);
export function watcherEyeTarget(save) { const k = watcherReopenedCount(save); return k ? save.watcher.reopened[k - 1].target : save?.watcher?.target; }
const WATCHER_REOPEN_MAX = 12; // WATCHER_ARC.reopen.at.length (2) + immersion.js?v=r1557-6197d377ab1a's top level (10): the reopened eyes, then one moved eye a re-fight at each deeper Immersion (watcher-depth.ts; a test keeps them equal)
// How many of the eyes ended were Through the Gate (step 9; save.watcher.gates, never more than the eyes ended).
export const watcherGates = (save) => Math.min(watcherFellings(save), Math.max(0, Math.floor(Number(save?.watcher?.gates) || 0)));
// Read-only views of save.scenes (the spider's tools must never write the save).
const witnessedOf = (save) => (save?.scenes?.witnessed && typeof save.scenes.witnessed === "object" ? save.scenes.witnessed : {});
const journalHas = (save, id) => Array.isArray(save?.narrative?.journal) && save.narrative.journal.some((j) => j?.recordId === id);
// A Pentagon's end: its first, certain reliquary (world-finds.ts) opened. An opened site may later be pruned from the record
// (FEAT_RECORD.sitesMax), and only opened ones are, so a first with no site left was opened.
const pentagonOpened = (save) => { const R = save?.feats?.reliquary, site = R?.firsts?.pentagon; if (typeof site !== "string" || !site) return false; const r = R?.sites?.[site]; return !r || r.state === "opened"; };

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
    // Step 2 (2026-12-14): the two witness beats that had no scene.
    Object.freeze({ id: "ring", scene: "watcher-ring", movement: "Being Read",
      line: "Five threads ended, and for a moment you were behind someone else's eyes: hands in lamplight, threading small things onto an iron ring. They left room for one more.",
      passed: (save) => threadsDone(save).length >= WATCHER_KEY_RULES.threadsForRing }),
    Object.freeze({ id: "fold", scene: "watcher-fold", movement: "Being Read",
      line: "When the reliquary opened, the wall beside it was watching, the way stone watches: without blinking, because it cannot.",
      passed: pentagonOpened }),
    // Step 3 (2026-12-15): the quest begins (watcher-gate.ts). Kept, Out There.
    Object.freeze({ id: "kept", scene: "watcher-kept", movement: "The Open Eye",
      line: "Past a thousand sections a traveller, not meeting your eyes, said it is kept, out there. That night a fire burned on a far ridge, and farther off another answered it.",
      passed: (save) => save?.watcher?.begun === true }),
    // Step 4 (2026-12-15): the Lid threshold passed (watcher-lid.ts), by whichever way; its scene is that way's (LID_SCENES).
    Object.freeze({ id: "lid", scene: "watcher-lid-keep", sceneOf: (save) => LID_SCENES[lidWayOf(save)] || "watcher-lid-keep", movement: "The Open Eye",
      line: "You know the way out to it now. It runs as straight as a cut, and someone has kept it clear a long time.",
      passed: (save) => save?.watcher?.begun === true && !!lidWayOf(save) }),
    // Step 5 (2026-12-15): the Eye threshold passed (watcher-eye.ts), into the Lidwardens' keep by whichever way (EYE_SCENES).
    Object.freeze({ id: "castle", scene: "watcher-eye-sewer", sceneOf: (save) => EYE_SCENES[eyeWayOf(save)] || "watcher-eye-sewer", movement: "The Open Eye",
      line: "Inside their keep a window is bricked up from within, and before it a chair stands with its back to it. The seat is worn smooth.",
      passed: (save) => save?.watcher?.begun === true && !!eyeWayOf(save) }),
    // Step 6 (2026-12-15): the Slash (watcher-slash.ts), carried over the crease by a fold, and the Tools (watcher-tools.ts), through
    // the last thin place; each plays the scene of the way taken (SLASH_SCENES, TOOLS_SCENES).
    Object.freeze({ id: "slash", scene: "watcher-slash-dais", sceneOf: (save) => SLASH_SCENES[slashWayOf(save)] || "watcher-slash-dais", movement: "The Open Eye",
      line: "Out past their castle the land is folded shut, creased like a letter. No road crosses the crease. You were carried over it.",
      passed: (save) => save?.watcher?.begun === true && !!slashWayOf(save) }),
    Object.freeze({ id: "tools", scene: "watcher-tools-dig", sceneOf: (save) => TOOLS_SCENES[toolsWayOf(save)] || "watcher-tools-dig", movement: "The Open Eye",
      line: "At the last thin place you went through, and on the far side nothing was kept: no fire, no warden, no wall. Nobody keeps anything that close.",
      passed: (save) => save?.watcher?.begun === true && !!toolsWayOf(save) }),
    // Step 7 (2026-12-15): the eye's arena first seen, the Watcher felled (the Lid), and waking at the Refuge (watcher-fight.ts).
    Object.freeze({ id: "seen", scene: "watcher-seen", movement: "Coda",
      line: "Past the last thin place the ground is laid in small stones: the sigil, wider than a field and unfinished at its edges, as if someone were still laying it. In the middle of it the eye was open, and it had been waiting.",
      passed: (save) => save?.watcher?.begun === true && save.watcher.seen === true }),
    Object.freeze({ id: "felled", scene: "watcher-lid-down", movement: "Coda",
      line: "It shut. The lid came down over the eye the way a hand comes down flat on a page, and whatever it had been about to write of you was never written.",
      passed: (save) => save?.watcher?.begun === true && watcherFellings(save) - watcherGates(save) >= 1 }), // struck: an eye ended that was not the gate
    // Step 9 (2026-12-15): the eye touched on its last breath, the four hidden conditions held (watcher-hidden.ts, watcher-fight.ts).
    Object.freeze({ id: "gate", scene: "watcher-gate", movement: "Coda",
      line: "You did not strike it. You touched the eye, and were one stone among thousands in a floor that goes on past seeing, the sigil one small tile in it. Then you were only yourself again.",
      passed: (save) => save?.watcher?.begun === true && save.watcher.ascended === true }),
    Object.freeze({ id: "woke", scene: "watcher-own-eyes", movement: "Coda",
      line: "You woke at Ember Refuge, by the Wayglass, as you do after a death, with everything you carried. Across the fire someone looked up at you, and flinched, and did not know why.",
      passed: (save) => save?.watcher?.begun === true && save.watcher.woke === true }),
  ]),
  // The Watcher's boons (step 7, the Lid Comes Down): `boonOffer` of them offered, one chosen, each about three Listener boons' worth
  // (far-array.ts BOONS); the same effect keys (game.ts characterStats, watcherBoonAdd).
  boons: Object.freeze({
    "lid-weight": Object.freeze({ name: "The Lid's Weight", text: "+9 melee damage.", melee: 9 }),
    "open-eye": Object.freeze({ name: "The Open Eye", text: "+9 spell and tool damage.", magic: 9 }),
    unwritten: Object.freeze({ name: "Unwritten", text: "+36 maximum health.", hp: 36 }),
    unread: Object.freeze({ name: "Unread", text: "+9% damage resistance.", guard: .09 }),
    coterminous: Object.freeze({ name: "Coterminous", text: "+15% movement speed.", speed: .15 }),
    "held-breath": Object.freeze({ name: "Held Breath", text: "+24 maximum stamina.", stamina: 24 }),
  }),
  boonOffer: 3,
  // Step 10 (watcher-mantle.ts): the Watcher's Mantle, Through the Gate's own gift: a form for `duration` s, resting `cooldown` s; it
  // senses foes and hidden ways within `sight` tiles, holds and returns at most `freeze` shots, and a dodge folds `fold` tiles, once
  // every `foldEvery` s. The bible's first draft, as it stands.
  mantle: Object.freeze({ duration: 20, cooldown: 120, sight: 6, freeze: 10, fold: 4, foldEvery: 6 }),
  // Step 10 (watcher-reopen.ts): after an ending the eye opens again farther out, at each of `at` sections in turn, one stage higher
  // each time (`stage`: the Watcher's health and blows, a share more per reopening).
  reopen: Object.freeze({ at: Object.freeze([2500, 4000]), stage: Object.freeze({ health: .3, damage: .15 }) }),
  get threatMax() { return THREAT_SIGIL.watched; }, // the Threat Sigil's top step once it has fallen (stages.ts THREAT_SIGIL.watched, read when asked: stages.ts may load after this module)
  // The Uncut Key (step 2). Six wards, one for each witness journey, in the bible's order; each is cut when its beat is passed
  // (a journey's end), and only on a key already held. `shape` is the Journal line written when it appears. Never says what the
  // key opens.
  key: Object.freeze({ title: "The Uncut Key", journalId: "watcher-key",
    blank: "No wards are cut in it. It is tarnished, and heavier than its size, and its bow is an open eye." }),
  wards: Object.freeze([
    Object.freeze({ id: "door", witness: "bells", beat: "door", shape: "The key has a ward now. It is cut square, notched at the top, like a door seen a long way off down a road. No one cut it." }),
    Object.freeze({ id: "measure", witness: "chain", beat: "map", shape: "There is a ward in the key that was not there before: one long bar, straight, the length of the twelfth link if it were pulled out true." }),
    Object.freeze({ id: "page", witness: "pages", beat: "book", shape: "One edge of the key's blade has come away ragged, the way a page comes away when it is torn out along the stitching." }),
    Object.freeze({ id: "suit", witness: "second", beat: "suit", shape: "Near the bow, the key's blade is turned in on itself, sharp, like a collar folded under by hands that had only seen it done." }),
    Object.freeze({ id: "thread", witness: "threads", beat: "ring", shape: "Five turns of fine wire are wound round the key's shank, tight and even. You did not wind them." }),
    Object.freeze({ id: "fold", witness: "pentagon", beat: "fold", shape: "One ward of the key is bent back flat on itself, the way stone buckles where two walls were pressed together." }),
  ]),
  // Where the blank lies: with the first witness piece taken, whichever it is. Each has its own words; the blank's follow.
  witnesses: Object.freeze({
    bells: Object.freeze({ began: (save) => bellsRung(save).length > 0, found: "Under the cracked bell, in the dust where its tongue would have fallen, lay a key." }),
    chain: Object.freeze({ began: (save) => Array.isArray(save?.lore?.surveyor?.links) && save.lore.surveyor.links.length > 0, found: "Beside the surveyor's link, set down as if by the same hand, lay a key." }),
    pages: Object.freeze({ began: (save) => pagesFound(save).length > 0, found: "Folded into the torn page, flat as a pressed leaf, was a key." }),
    second: Object.freeze({ began: (save) => secondFound(save) > 0, found: "Where she had stood, pressed into the ground under a heel, was a key." }),
    threads: Object.freeze({ began: (save) => threadsStarted(save).length > 0, found: "Under the relic, where no one would have dropped it, lay a key." }),
    pentagon: Object.freeze({ began: pentagonOpened, found: "Set into the reliquary's lining, as if it had been part of it, was a key." }),
  }),
});
// The Lid's ways (watcher-lid.ts WATCHER_LID.ways) and the scene each plays (scenes.ts; all titled The Lid). Read only.
export const LID_SCENES = Object.freeze({ crypt: "watcher-lid-crypt", tunnel: "watcher-lid-tunnel", keep: "watcher-lid-keep", lens: "watcher-lid-lens" });
const lidWayOf = (save) => { const w = save?.watcher?.ways?.lid; return typeof w === "string" && Object.hasOwn(LID_SCENES, w) ? w : null; };
// The Eye's ways (watcher-eye.ts WATCHER_EYE.ways) and the scene each plays (scenes.ts; all titled The Eye). Read only.
export const EYE_SCENES = Object.freeze({ sewer: "watcher-eye-sewer", window: "watcher-eye-window", key: "watcher-eye-key" });
const eyeWayOf = (save) => { const w = save?.watcher?.ways?.eye; return typeof w === "string" && Object.hasOwn(EYE_SCENES, w) ? w : null; };
// The Slash's ways (watcher-slash.ts WATCHER_SLASH.ways) and the Tools' (watcher-tools.ts WATCHER_TOOLS.ways), and their scenes
// (scenes.ts; titled The Slash and The Tools). Read only.
export const SLASH_SCENES = Object.freeze({ dais: "watcher-slash-dais", refold: "watcher-slash-refold", seam: "watcher-slash-seam" });
const slashWayOf = (save) => { const w = save?.watcher?.ways?.slash; return typeof w === "string" && Object.hasOwn(SLASH_SCENES, w) ? w : null; };
export const TOOLS_SCENES = Object.freeze({ dig: "watcher-tools-dig", skiff: "watcher-tools-skiff", annex: "watcher-tools-annex" });
const toolsWayOf = (save) => { const w = save?.watcher?.ways?.tools; return typeof w === "string" && Object.hasOwn(TOOLS_SCENES, w) ? w : null; };
// A beat's scene on this journey (one beat, the Lid, plays the scene of the way taken).
export const watcherSceneOf = (b, save) => (b.sceneOf ? b.sceneOf(save) : b.scene);
// The key's numbers (data, not literals in the rules).
export const WATCHER_KEY_RULES = Object.freeze({ threadsForRing: 5, version: 1 });
const WARD = Object.freeze(Object.fromEntries(WATCHER_ARC.wards.map((w) => [w.id, w])));
const WITNESS_ORDER = Object.keys(WATCHER_ARC.witnesses);
// Save-supplied ids are looked up only as own keys (1292 review: "toString" or "hasOwnProperty" in a hand-edited save is no witness
// and no ward).
const isWitness = (id) => typeof id === "string" && Object.hasOwn(WATCHER_ARC.witnesses, id);
const isWard = (id) => typeof id === "string" && Object.hasOwn(WARD, id);
// Where a key held came from: a witness piece, or (step 3) given by a hushed traveller past a thousand sections.
export const WATCHER_KEY_GIVEN = "given";
const keyFrom = (id) => isWitness(id) || id === WATCHER_KEY_GIVEN;
const BEAT = Object.freeze(Object.fromEntries(WATCHER_ARC.beats.map((b) => [b.id, b])));
export const watcherBeatOf = (id) => (typeof id === "string" && Object.hasOwn(BEAT, id) ? BEAT[id] : null);
const journalId = (b) => `${WATCHER_ARC.journalPrefix}${b.id}`;

// A beat has happened (the game calls this where it happens, after the thing itself is saved). Writes its Journal line once and
// plays its scene once (or keeps it waiting behind another). Returns true the first time, false after, or when not yet passed.
export function watcherBeat(save, id) {
  const b = watcherBeatOf(id); if (!b || !save?.narrative || !b.passed(save)) return false;
  const journal = (save.narrative.journal ||= []), first = !journal.some((j) => j?.recordId === journalId(b));
  if (first) journal.push({ recordId: journalId(b), instanceKey: `record:${journalId(b)}`, title: WATCHER_ARC.heading, text: b.line, provenance: "original" });
  const scene = watcherSceneOf(b, save); if (!witnessedOf(save)[scene]) queueOrWaitScene(save, scene, `beat:${b.id}`);
  return first;
}

// Beats this journey has passed whose scene it has not seen and is not about to (a journey from before 2026-12-13, or a scene
// skipped by a crash before it began). The Watcher tab offers each to watch.
export function watcherBeatsOwed(save) {
  const s = save?.scenes || {}, seen = witnessedOf(save), waiting = new Set(Array.isArray(s.waiting) ? s.waiting : []);
  return WATCHER_ARC.beats.filter((b) => { const id = watcherSceneOf(b, save); return b.passed(save) && !seen[id] && s.pending?.sceneId !== id && !waiting.has(id); });
}
// The scenes of the arc already witnessed, in the arc's order (each replays from the Watcher tab).
export function watcherScenesWitnessed(save) {
  const seen = witnessedOf(save);
  return WATCHER_ARC.beats.filter((b) => seen[watcherSceneOf(b, save)]).map((b) => SCENE_DEFINITIONS[watcherSceneOf(b, save)]);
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
    const id = watcherSceneOf(b, save), line = journalHas(save, journalId(b)), seen = w[id] === true; if (!line && !seen) continue;
    const def = SCENE_DEFINITIONS[id];
    out.push({ title: def.title, ...(line ? { journal: b.line } : {}), ...(seen ? { scene: def.shots.map((q) => q.caption).join(" ") } : {}) });
  }
  const k = watcherKeyStatus(save);
  // The key: its count, then the wards there (newest first), then where it lay (the spider's lines are clipped, so the newest first).
  if (k) { const lines = watcherEntries(save).filter((j) => isKeyRecord(j.recordId)), wards = lines.filter((j) => j.recordId !== KEY_ID).reverse(), found = lines.filter((j) => j.recordId === KEY_ID);
    out.push({ title: WATCHER_ARC.key.title, journal: [`${k.cut} of ${k.of} wards.`, ...[...wards, ...found].map((j) => String(j.text || ""))].join(" ") }); }
  for (const j of watcherEntries(save)) { const id = String(j.recordId || ""); if (!id.startsWith(WATCHER_ARC.journalPrefix) && !isKeyRecord(id)) out.push({ title: WATCHER_ARC.heading, journal: String(j.text || "") }); }
  return out;
}

// ------------------------------------------------------------------------------------------------ the Uncut Key (step 2)
const KEY_ID = WATCHER_ARC.key.journalId, WARD_PREFIX = "watcher-ward:", MURAL_ID = "watcher-mural";
const isKeyRecord = (id) => id === KEY_ID || String(id).startsWith(WARD_PREFIX);
const writeLine = (save, recordId, text) => { const journal = (save.narrative.journal ||= []); if (journal.some((j) => j?.recordId === recordId)) return false; journal.push({ recordId, instanceKey: `record:${recordId}`, title: WATCHER_ARC.heading, text, provenance: "original" }); return true; };

// save.watcher (additive at schema 14): the key ({ from: the witness it lay with }, or null) and the wards cut, in the order
// they appeared; from step 3, `begun`, `target` and `sites` (below). Unknown fields are kept.
export function ensureWatcher(save) {
  const raw = save.watcher && typeof save.watcher === "object" && !Array.isArray(save.watcher) ? save.watcher : {};
  const key = raw.key && typeof raw.key === "object" && !Array.isArray(raw.key) && keyFrom(raw.key.from) ? { ...raw.key } : null;
  const wards = key ? [...new Set((Array.isArray(raw.wards) ? raw.wards : []).filter(isWard))] : [];
  save.watcher = { ...raw, v: Math.max(WATCHER_KEY_RULES.version, Number(raw.v) || 0), key, wards };
  // Step 3 (the gate; watcher-gate.ts): `begun: true` stands only with a key, a whole target and one site for each threshold, each
  // a section ({ rx, ry }) or, for the Eye, a castle corner ({ X, Y }), all whole numbers; otherwise `begun` alone is dropped, so the
  // gate can begin again. The target, the sites and every other field are kept as they are (nothing reads them unless begun).
  const int = Number.isInteger, sec = (q) => !!q && typeof q === "object" && int(q.rx) && int(q.ry);
  const sites = raw.sites && typeof raw.sites === "object" && !Array.isArray(raw.sites) ? raw.sites : null;
  const whole = !!key && sec(raw.target) && !!sites && WATCHER_THRESHOLDS.every((t) => (t === "eye" ? !!sites.eye && typeof sites.eye === "object" && int(sites.eye.X) && int(sites.eye.Y) : sec(sites[t])));
  if (raw.begun === true && !whole) delete save.watcher.begun;
  // Step 7 (watcher-fight.ts): each only when present (a journey that never reached the eye keeps exactly what it had). `felled` a
  // whole count; `at` the rings it fell at (whole, one each); `offer` and `boons` known Watcher boons (an offer is three at most, and
  // only while felled); `seen` and `woke` true or gone.
  const W = save.watcher, n0 = (v) => Math.max(0, Math.floor(Number(v) || 0)), known = (id) => typeof id === "string" && Object.hasOwn(WATCHER_ARC.boons, id);
  if (raw.felled !== undefined) W.felled = n0(raw.felled);
  if (raw.at !== undefined) W.at = (Array.isArray(raw.at) ? raw.at : []).map(n0).slice(0, Math.max(0, W.felled || 0));
  // The Watcher fought again at a greater depth (Tim, 2026-12-30; watcher-depth.ts): `depths` the Immersion each eye fell at (whole,
  // one each, cut to the fellings), only when present.
  if (raw.depths !== undefined) W.depths = (Array.isArray(raw.depths) ? raw.depths : []).map(n0).slice(0, Math.max(0, W.felled || 0));
  if (raw.boons !== undefined) W.boons = (Array.isArray(raw.boons) ? raw.boons : []).filter(known).slice(0, Math.max(0, W.felled || 0));
  if (raw.offer !== undefined) W.offer = (W.felled || 0) > (W.boons?.length || 0) ? [...new Set((Array.isArray(raw.offer) ? raw.offer : []).filter(known))].slice(0, WATCHER_ARC.boonOffer) : [];
  // The boons still owed queue (2026-12-16, Tim): `offer` is the one shown, `offers` the ones waiting behind it, one for each eye
  // ended and not yet chosen for. Each queued offer is cleaned as `offer` is; the queue is cut to what is owed, and gone when empty.
  // A journey from before the queue that ended a second eye with its first boon unchosen lost that offer when the second overwrote
  // it: what is owed and missing is offered again, from the same roll (watcherBoonOffer), for the earliest eyes not chosen for.
  if (raw.offer !== undefined || raw.offers !== undefined) {
    const owed = Math.max(0, (W.felled || 0) - (W.boons?.length || 0)), clean = (o) => [...new Set((Array.isArray(o) ? o : []).filter(known))].slice(0, WATCHER_ARC.boonOffer);
    const queue = [...(W.offer?.length ? [W.offer] : []), ...(Array.isArray(raw.offers) ? raw.offers : []).map(clean).filter((o) => o.length)].slice(0, owed);
    for (let k = (W.boons?.length || 0) + 1; queue.length < owed; k++) queue.push(watcherBoonOffer(save.seed, k));
    W.offer = queue.shift() || []; if (queue.length) W.offers = queue; else delete W.offers;
  }
  for (const k of ["seen", "woke"]) if (raw[k] !== undefined && raw[k] !== true) delete W[k];
  // Step 9 (watcher-fight.ts, Through the Gate): `ascended` true or gone; `gates` a whole count, no more than the eyes ended (and at
  // least one while ascended); `ending` "lid" or "gate", or gone.
  if (raw.ascended !== undefined && raw.ascended !== true) delete W.ascended;
  if (raw.gates !== undefined || W.ascended === true) { const g = Math.min(W.felled || 0, n0(raw.gates)); if (W.ascended === true && (W.felled || 0) >= 1) W.gates = Math.max(1, g); else if (raw.gates !== undefined) W.gates = g; }
  if (raw.ending !== undefined && raw.ending !== "lid" && raw.ending !== "gate") delete W.ending;
  // Step 10: the reopenings (watcher-reopen.ts), each whole or the list cut there; the Mantle (watcher-mantle.ts), its record whole.
  if (raw.reopened !== undefined) { const out = []; for (const r of Array.isArray(raw.reopened) ? raw.reopened : []) { if (out.length >= WATCHER_REOPEN_MAX || !r || typeof r !== "object" || !sec(r.target)) break; const sites = (Array.isArray(r.sites) ? r.sites : []).filter(sec).map((q) => ({ rx: q.rx, ry: q.ry })); out.push({ ...r, at: n0(r.at), target: { rx: r.target.rx, ry: r.target.ry }, sites, keeps: sites.map((_, j) => (sec(r.keeps?.[j]) ? { rx: r.keeps[j].rx, ry: r.keeps[j].ry } : null)) }); } W.reopened = out; }
  ensureMantleRecord(W, save);
  return save.watcher;
}
// The Mantle's record (step 10; watcher-mantle.ts), normalised when present; a Wayfarer through the gate who holds none is given it, and
// its skin (a journey that went through before step 10).
export function ensureMantleRecord(W, save = null) {
  if (W.ascended !== true && W.mantle?.ready !== true) { if (W.mantle !== undefined) delete W.mantle; return W; } // held only once given
  const A = WATCHER_ARC.mantle, num = (v) => Math.max(0, Number(v) || 0), raw = W.mantle && typeof W.mantle === "object" && !Array.isArray(W.mantle) ? W.mantle : {};
  const left = Math.min(A.duration, num(raw.left)), frozen = left > 0 ? (Array.isArray(raw.frozen) ? raw.frozen : []).filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y)).slice(0, A.freeze).map((q) => ({ x: q.x, y: q.y, damage: Math.max(1, Number(q.damage) || 1) })) : [];
  W.mantle = { ...raw, ready: true, left, rest: Math.min(A.cooldown, num(raw.rest)), frozen, throwIn: num(raw.throwIn), foldIn: Math.min(A.foldEvery, num(raw.foldIn)), seq: Math.floor(num(raw.seq)) };
  if (save && !ownsSkin(save, MANTLE_SKIN)) grantSkin(save, MANTLE_SKIN);
  return W;
}
// The boons offered for the `count`th eye ended (1-based): `boonOffer` of them, in an order rolled from the seed and the count.
export function watcherBoonOffer(seed, count) {
  return Object.keys(WATCHER_ARC.boons).map((id) => ({ id, k: hashSeed(`${seed}:watcher:boons:v1:${count}:${id}`) })).sort((a, b) => a.k - b.k || (a.id < b.id ? -1 : 1)).slice(0, WATCHER_ARC.boonOffer).map((o) => o.id);
}
// The Watcher boons chosen, added into the Far Gate's totals (game.ts characterStats, beside the Queen's: crown-finale.ts crownBoonAdd).
// A re-fight's boon is a lesser one (Tim, 2026-12-30; watcher-depth.ts watcherBoonScale, by the order the eyes fell in).
export function watcherBoonAdd(t, save) {
  const list = Array.isArray(save?.watcher?.boons) ? save.watcher.boons : [];
  for (let i = 0; i < list.length; i++) { const id = list[i], b = typeof id === "string" && Object.hasOwn(WATCHER_ARC.boons, id) ? WATCHER_ARC.boons[id] : null, s = watcherBoonScale(i); if (b) for (const k of Object.keys(t)) t[k] += (Number(b[k]) || 0) * s; }
  return t;
}
// The four thresholds, in the order they are passed (docs/narrative-bible.md section 9).
export const WATCHER_THRESHOLDS = Object.freeze(["lid", "eye", "slash", "tools"]);
// Read-only views (the spider's tools and the Journal must not write the save).
export const watcherKeyHeld = (save) => !!(save?.watcher?.key && keyFrom(save.watcher.key.from));
export function watcherKeyStatus(save) {
  if (!watcherKeyHeld(save)) return null;
  const wards = (Array.isArray(save.watcher.wards) ? save.watcher.wards : []).filter(isWard);
  return { title: WATCHER_ARC.key.title, from: save.watcher.key.from, wards: [...new Set(wards)], cut: new Set(wards).size, of: WATCHER_ARC.wards.length };
}
// A journey that has taken a witness piece but holds no key (one from before this step): the Watcher tab lets it look.
export const watcherKeyOwed = (save) => !watcherKeyHeld(save) && WITNESS_ORDER.some((w) => WATCHER_ARC.witnesses[w].began(save));

// The wards earned and not yet there appear, in the bible's order, each with its line. Only on a key held. Returns their ids.
export function cutWatcherWards(save) {
  if (!watcherKeyHeld(save) || !save?.narrative) return [];
  const w = ensureWatcher(save), out = [];
  for (const ward of WATCHER_ARC.wards) if (!w.wards.includes(ward.id) && BEAT[ward.beat].passed(save)) { w.wards.push(ward.id); writeLine(save, `${WARD_PREFIX}${ward.id}`, ward.shape); out.push(ward.id); }
  return out;
}
// A witness piece was just taken (`from`: a WATCHER_ARC.witnesses id; the game calls this after the piece is saved). The first
// time any is, the blank lies with it; then any ward earned appears. With `from` omitted (the Watcher tab, for a journey from
// before), the key is found with the first witness this journey began. Returns { found, wards } or null when nothing changed.
export function uncutKey(save, from = null) {
  if (!save?.narrative) return null;
  let found = false;
  if (!watcherKeyHeld(save)) {
    const at = from ? (isWitness(from) && WATCHER_ARC.witnesses[from].began(save) ? from : null) : WITNESS_ORDER.find((w) => WATCHER_ARC.witnesses[w].began(save));
    if (!at) return null;
    const w = ensureWatcher(save); w.key = { from: at }; w.wards = [];
    writeLine(save, KEY_ID, `${WATCHER_ARC.witnesses[at].found} ${WATCHER_ARC.key.blank}`); found = true;
  }
  const wards = cutWatcherWards(save);
  return found || wards.length ? { found, wards, ...watcherKeyStatus(save) } : null;
}
// The blank given (step 3): past a thousand sections, a hushed traveller hands it to a Wayfarer who holds none. Writes the key's line
// (`given`: the giving, then the blank) and cuts every ward already earned. Returns as uncutKey, or null when a key is already held.
export function giveUncutKey(save, given) {
  if (!save?.narrative || watcherKeyHeld(save)) return null;
  const w = ensureWatcher(save); w.key = { from: WATCHER_KEY_GIVEN }; w.wards = [];
  writeLine(save, KEY_ID, `${given} ${WATCHER_ARC.key.blank}`);
  return { found: true, wards: cutWatcherWards(save), ...watcherKeyStatus(save) };
}
// ------------------------------------------------------------------------------------------------ the beats inside the pieces (step 3b)
// Each witness journey shows the sigil inside its own pieces once, partway (docs/narrative-bible.md section 9, the table's middle
// column): the fourth bell's Glimpse ends at a shrine (bells.ts BELL_SHRINE), link six carries a second slip (surveyor.ts
// SURVEYOR_SIXTH), from the fourth torn page an eyelid is drawn in the margin (torn-pages.ts PAGE_EYELID), the third sighting stands
// at a Watcher's Shrine (second-wayfarer.ts SECOND_WAYFARER.shrine; only where that section was first seen with it), and from the
// third thread ended the Tome's new book carries the sigil as a watermark (watcherWatermarked). Each writes one line under The
// Watcher the first time it holds (read from state the game keeps; the game calls watcherPieces after every witness piece).
export const WATCHER_PIECES = Object.freeze([
  Object.freeze({ id: "bell", witness: "bells", line: "The fourth bell: on the road home the walker passed a shrine with an eye cut in its lid, and did not look at it. No one on that road ever does.",
    passed: (save) => bellsRung(save).length >= 4 }),
  Object.freeze({ id: "link", witness: "chain", line: "Folded inside the sixth page of Corwin's notes, a second slip in the same cramped hand: \"Measured out past the last cairn, to an eye. It measured back.\"",
    passed: (save) => Array.isArray(save?.lore?.surveyor?.links) && new Set(save.lore.surveyor.links).size >= 6 }),
  Object.freeze({ id: "page", witness: "pages", line: "From the fourth torn page on, someone has drawn in the margin, small and careful, an eye with its lid shut.",
    passed: (save) => pagesFound(save).length >= 4 }),
  Object.freeze({ id: "sighting", witness: "second", line: "The third time you saw her she stood by a Watcher's shrine with her back to it, the way people stand by a wall they have always known.",
    passed: (save) => save?.lore?.second?.shrine === true && secondFound(save) >= 3 }),
  Object.freeze({ id: "watermark", witness: "threads", line: "Held to the light, the Tome's newest book shows a watermark through its paper: a lid, an eye, a stroke across, and small tools below. The paper was plain before.",
    passed: (save) => threadsDone(save).length >= WATCHER_PIECE_RULES.watermarkFrom }),
]);
export const WATCHER_PIECE_RULES = Object.freeze({ watermarkFrom: 3, prefix: "watcher-piece:" });
// Writes the line of every piece beat that holds and is not yet written, in table order. Returns their ids.
export function watcherPieces(save) {
  if (!save?.narrative) return [];
  const out = []; for (const p of WATCHER_PIECES) if (p.passed(save) && writeLine(save, `${WATCHER_PIECE_RULES.prefix}${p.id}`, p.line)) out.push(p.id);
  return out;
}
// The threads whose book carries the watermark: those ended third or later, in the order their ends were written (the Journal's
// `thread:<id>:end` lines). Read only (main.ts renderTome).
export function watcherWatermarked(save) {
  const ends = (Array.isArray(save?.narrative?.journal) ? save.narrative.journal : []).map((j) => /^thread:([^:]+):end$/.exec(String(j?.recordId || ""))?.[1]).filter(Boolean);
  return new Set([...new Set(ends)].slice(WATCHER_PIECE_RULES.watermarkFrom - 1));
}
// The Pentagon mural The Eye That Does Not Close (pentagon-halls.ts unclosingEye), read: one line under The Watcher, once.
export const WATCHER_MURAL_LINE = "In a Pentagon's hall the sigil is laid in small stones. Those of the eye are worn smooth, as if by many hands. No one has touched the lid.";
export function watcherMural(save) { return !!save?.narrative && writeLine(save, MURAL_ID, WATCHER_MURAL_LINE); }
