// Hidden Deeds, phase 1 (Tim, 2026-12-12: "the goal of the game is to get stronger by playing the game... as you're out exploring
// you find things new about the world"; "if you do like 60 ice tiles you get the Moon Veil or something like that"). A second way
// into the route-b quests of quests.ts: each of six quests has a hidden deed tied to a family of land (region-leads.ts
// REGION_FAMILIES), done by ordinary play. Pure data and rules over the save; hidden-deeds-run.ts runs them on the Game (the
// events, the opening, the banner, the spider's beat and lines).
//
// THE TABLE (HIDDEN_DEEDS): every count, family and gate. Each quest lists its thematic options ({ on, family, n }); the world's
// seed picks one option per quest (stream HIDDEN_DEEDS.stream), in table order, skipping an option whose family an earlier quest
// already took (so each world spreads its deeds over six families), and the pick is saved the first time it is read
// (save.deeds.picks) and never moved by a later table. `gate` is the deed's own Aperture gate (a band index, as QUESTS' gates):
// lower than the giver's, so a deed can open its quest before any giver would. Every other part of the quest's admission is
// quests.ts questDue's, unchanged: not opened before, its ability still to be found under the journey's rules (Classic and
// Exploration alike), the robot and the far road where a quest asks for them.
//
// THE EVENTS (`on`): counted only when they happen, never per frame. The family is read once per event with the memoised
// familyAt (the section the deed counts for: in a crossing, the section its door opens from).
//   section  a section of the family entered for the first time (new ground)
//   sail     a section of the family entered for the first time while sailing or swimming
//   kill     a fight won there (any foe that counts as a kill)
//   elite    an elite or notable foe felled there
//   lowKill  a fight won there with the Wayfarer's health under HIDDEN_DEEDS.lowHealth
//   clear    a crossing whose door opens there cleared for the first time
//   chest    a chest opened there
// THE STATES: counting; felt (done while its gate is not yet met: the spider says something stirs, and it opens the moment the
// gate is met); done and opened (the quest opens there and then: no trip to town). Whichever comes first, the deed or the giver,
// opens the quest, once; a deed done after its quest was opened another way is still written under Deeds and opens nothing.
// A deed whose quest's ability is already held or earned no longer counts and is never told.
//
// SAVE (additive at schema 14; ensureHiddenDeeds in freshSave and migrateSave; unknown fields kept):
//   save.deeds = { v: 1, picks: { questId: { on, family, n } } | null (made on first read, from the seed), counts: { questId: n },
//                  hints: { questId: murmurs said (0 to 2) }, felt: { questId: play seconds }, done: { questId: play seconds },
//                  opened: { questId: play seconds } }
import { hashSeed } from "./random.js?v=r1340-f7822bfcc9b6";
import { QUESTS, questDue } from "./quests.js?v=r1340-f7822bfcc9b6";
import { REGION_FAMILIES, FAMILY_IDS } from "./region-leads.js?v=r1340-f7822bfcc9b6";

const f = Object.freeze;
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : d; };
const NONE = f([]);

// ---------------------------------------------------------------- data
const o = (on, family, n) => f({ on, family, n });
export const HIDDEN_DEEDS = f({
  v: 1,
  stream: "hidden-deeds:v1",
  hints: f([.5, .85]), // the spider's murmurs: at these shares of the count, at most once each
  lowHealth: .25, // lowKill: the Wayfarer's health below this share of its most
  beat: 1.6, // seconds of the spider's beat (a hop and a glint) when a deed is uncovered
  // The quests, in the order their families are taken. Counts are set so ordinary play in that land trips a deed over a few hours,
  // and a player who sets out to grind it there (kills, elites, clears: Tim, 2026-12-12, "if you want to grind up relics you should
  // be able to") trips it faster. Every quest has at least one such option beside the exploring ones.
  quests: f({
    "arc-wave": f({ gate: f({ tier: 5 }), options: f([o("sail", "water", 10), o("chest", "water", 6), o("kill", "water", 30)]) }), // the sea's swell
    "power-aegis": f({ gate: f({ tier: 8 }), options: f([o("section", "frost", 12), o("lowKill", "frost", 5), o("elite", "peaks", 3), o("kill", "frost", 35)]) }), // a guard that holds in the cold
    "essence-walk": f({ gate: f({ tier: 10 }), options: f([o("lowKill", "strange", 5), o("clear", "strange", 3), o("lowKill", "fen", 5)]) }), // spells that go the wrong way round; your legs pay
    "blade-stream": f({ gate: f({ tier: 3 }), options: f([o("kill", "fire", 40), o("elite", "fire", 3), o("kill", "strange", 40)]) }), // lamps put out, their light kept in the blades
    "glyph-mine": f({ gate: f({ tier: 5 }), options: f([o("chest", "desert", 8), o("clear", "fen", 3), o("chest", "peaks", 8), o("clear", "desert", 3)]) }), // sigils dug up, set under your feet
    tempo: f({ gate: f({ tier: 3 }), options: f([o("kill", "peaks", 40), o("elite", "forest", 3), o("kill", "desert", 45)]) }), // a beat to every blow
  }),
});
export const DEED_IDS = f(Object.keys(HIDDEN_DEEDS.quests));
export const DEED_ONS = f(["section", "sail", "kill", "elite", "lowKill", "clear", "chest"]);

// The words. A deed is named only once it is done (the Journal's Deeds, the spider's knowledge); until then nothing names it,
// its count or its reward. `land` is the family's own name (region-leads.ts REGION_FAMILIES: "the frost").
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const KIND_WORDS = f({
  section: f({ name: (l) => `Wanderer of ${l}`, text: (n, l) => `crossed ${n} sections of ${l} never walked before` }),
  sail: f({ name: (l) => `Swell-rider of ${l}`, text: (n, l) => `swam or sailed into ${n} new sections of ${l}` }),
  kill: f({ name: (l) => `Victor of ${l}`, text: (n, l) => `won ${n} fights in ${l}` }),
  elite: f({ name: (l) => `Bane of ${l}`, text: (n, l) => `felled ${n} of ${l}'s champions` }),
  lowKill: f({ name: (l) => `Last Stand in ${l}`, text: (n, l) => `won ${n} fights in ${l} with your health under a quarter` }),
  clear: f({ name: (l) => `Delver of ${l}`, text: (n, l) => `cleared ${n} crossings whose doors open in ${l}` }),
  chest: f({ name: (l) => `Finder in ${l}`, text: (n, l) => `opened ${n} chests in ${l}` }),
});
// The spider's lines, by family (Tim's example: "Something answered in the ice. I've triangulated it."). `murmur`: the two hints
// (half way, then nearly there), mysterious, never a count or a reward. `found`: the deed uncovered and its quest opened. `felt`:
// done while its gate is not met. `ready`: a felt deed opening as its gate is met. `alone`: the land itself, before the spider wakes.
export const DEED_VOICE = f({
  desert: f({ murmur: f(["The sand keeps shifting under us, as if it were counting.", "The dunes are holding their breath…"]), found: "Something answered under the sand. I've triangulated it.", felt: "The sand stirred for you just then. It isn't ready to show us what. Not yet.", ready: "The sand has made up its mind. I've triangulated it.", alone: "The sand shifts under you, and settles as if it had decided something." }),
  peaks: f({ murmur: f(["The stone up here is listening.", "The peaks are humming. Very low…"]), found: "Something answered in the high stone. I've triangulated it.", felt: "The peaks noticed you. They're not ready to say why. Not yet.", ready: "The high stone has made up its mind. I've triangulated it.", alone: "Somewhere above, a stone shifts and settles, as if it had decided something." }),
  water: f({ murmur: f(["The water keeps turning toward us.", "The swell is pulling at something…"]), found: "Something answered under the water. I've triangulated it.", felt: "The water knows us now. It isn't ready to give it up. Not yet.", ready: "The water has made up its mind. I've triangulated it.", alone: "A swell runs under you against the wind, and is gone." }),
  frost: f({ murmur: f(["The cold here hums…", "The ice is ringing. Can you hear it?"]), found: "Something answered in the ice. I've triangulated it.", felt: "Something stirred in the ice just then. It isn't ready for us. Not yet.", ready: "The ice has made up its mind. I've triangulated it.", alone: "The ice under you rings once, like a struck glass." }),
  forest: f({ murmur: f(["The trees lean when we pass.", "Every leaf here is facing us…"]), found: "Something answered in the green. I've triangulated it.", felt: "The forest stirred for you. It isn't ready to say. Not yet.", ready: "The green has made up its mind. I've triangulated it.", alone: "The trees lean in, all at once, and straighten." }),
  fire: f({ murmur: f(["The embers lean toward you.", "The heat here keeps time with your blade…"]), found: "Something answered in the fire. I've triangulated it.", felt: "The embers flared for you. They're not ready yet. Not yet.", ready: "The fire has made up its mind. I've triangulated it.", alone: "Every ember near you flares at once, and dims." }),
  fen: f({ murmur: f(["The mire is whispering to itself.", "The fog keeps closing behind us, then opening…"]), found: "Something answered in the mire. I've triangulated it.", felt: "The fen stirred for you. It isn't ready to show us. Not yet.", ready: "The mire has made up its mind. I've triangulated it.", alone: "Bubbles rise all over the mire at once, and stop." }),
  strange: f({ murmur: f(["The wrong ground here keeps rearranging.", "Something here is turning the wrong way round…"]), found: "Something answered in the strange land. I've triangulated it.", felt: "The strange land turned toward you. It isn't ready. Not yet.", ready: "The strange land has made up its mind. I've triangulated it.", alone: "For a moment the ground turns the wrong way round under you, and rights itself." }),
});
export const DEED_WORDS = f({
  banner: "DEED UNCOVERED",
  stirs: "SOMETHING STIRS",
  journal: "Deeds",
  follow: "Follow it",
  giver: "You've found your own way to it, I hear. The land told you before I could.", // the giver, once a deed opened their quest
  murmur: (line) => `The Relic Hunter murmurs: "${line}"`,
  says: (line) => `The Relic Hunter: "${line}"`,
  occluded: "My vision is occluded.",
  carried: "CARRIED", // the banner when the Relic Hunter does a giver's step in the field (deed leads)
});
// Deed leads (Tim, 2026-12-12): a quest a deed opened never sends the Wayfarer back to the Refuge. A step at the giver (a delivery,
// `on: "speak"`, or the meal at their table) is done in the field the moment the step it needs is done (the meal: at once), the
// Relic Hunter carrying it (quest-places.ts questCarry). Per quest: `steps` the Journal's words for its steps on that road, `spider`
// its line (the banner's and its voice), `alone` the line before the spider wakes, `giver` the giver's word next time they are met.
// A quest not listed takes deedCarryWords' plain lines.
export const DEED_CARRY = f({
  "glyph-mine": f({
    steps: f({ sela: "The Relic Hunter carries the five sigils to Sela for you." }),
    spider: "Five sigils, all humming. I'll carry these to Sela.",
    alone: "The five sigils grow warm in your hand and are gone, as if someone in the Refuge had called for them.",
    giver: "Your spider brought me the five sigils, still humming. I chose one and sent it back to you; it's under your feet now.",
  }),
  "essence-walk": f({
    steps: f({ meal: "No need for Hollis Dray's table: the land already turned you the wrong way round.", starfield: "Clear a crossing that opens on stars (a Starfield)." }),
    spider: "No need to go back for Hollis's broth: the land already turned you the wrong way round. I'll tell him. Find the stars.",
    alone: "Your stomach turns the wrong way round, as if you had eaten something strange. Stars, something says. Find the stars.",
    giver: "Your spider told me. The land turned you round before my broth could. Sit down and eat anyway, some time.",
  }),
});
export function deedCarryWords(id) {
  const C = DEED_CARRY[id]; if (C) return C;
  const name = QUESTS[id]?.giverName || "the giver";
  return { steps: {}, spider: `I'll carry these to ${name}.`, alone: `What you carried grows warm and is gone, as if ${name} had called for it.`, giver: "Your spider brought them. Thank you." };
}

// ---------------------------------------------------------------- the picks (fixed per world)
// The pick for a seed: one option per quest, in table order, each quest's options in seeded order, the first whose family no
// earlier quest took (the first in seeded order when every family is taken). Pure: the same seed, the same picks.
export function deedPick(seed) {
  const out = {}, taken = new Set();
  for (const id of DEED_IDS) {
    const opts = HIDDEN_DEEDS.quests[id].options, order = opts.map((q, i) => [hashSeed(`${seed}:${HIDDEN_DEEDS.stream}:${id}:${i}`), i, q]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const q = (order.find((e) => !taken.has(e[2].family)) || order[0])[2]; taken.add(q.family);
    out[id] = { on: q.on, family: q.family, n: q.n };
  }
  return out;
}
const validPick = (p) => plain(p) && DEED_ONS.includes(p.on) && FAMILY_IDS.includes(p.family) && whole(p.n) > 0;
const hasSeed = (save) => save?.seed !== undefined && save?.seed !== null && save?.seed !== "";
// The journey's picks: made from the seed the first time they are read (once the journey has its seed) and saved; read from
// there ever after. Null before the seed is set.
export function deedPicks(save) {
  const D = deedRecord(save); if (!D) return null;
  if (D.picks) return D.picks;
  if (!hasSeed(save)) return null;
  D.picks = deedPick(save.seed); return D.picks;
}

// ---------------------------------------------------------------- the record
const stamps = (raw) => { const out = {}; if (plain(raw)) for (const id of DEED_IDS) if (raw[id] !== undefined && Number.isFinite(Number(raw[id])) && Number(raw[id]) >= 0) out[id] = Math.floor(Number(raw[id])); return out; };
// Normalises save.deeds (additive; unknown fields and unknown quests' entries in its own maps kept). `from`: the raw save a
// migration reads (a save from before deeds gets an empty record: picks on first read, counts from zero).
export function ensureHiddenDeeds(save, from = undefined) {
  if (!plain(save)) return null;
  const had = plain(save.deeds) && !(from !== undefined && !plain(from?.deeds)), raw = had ? save.deeds : {};
  let picks = null;
  if (plain(raw.picks)) { const p = {}; let ok = true; for (const id of DEED_IDS) { if (validPick(raw.picks[id])) p[id] = { on: raw.picks[id].on, family: raw.picks[id].family, n: whole(raw.picks[id].n) }; else ok = false; } picks = ok ? { ...raw.picks, ...p } : null; }
  const counts = {}; if (plain(raw.counts)) for (const id of DEED_IDS) { const n = whole(raw.counts[id]); if (n > 0) counts[id] = n; }
  const hints = {}; if (plain(raw.hints)) for (const id of DEED_IDS) { const n = Math.min(HIDDEN_DEEDS.hints.length, whole(raw.hints[id])); if (n > 0) hints[id] = n; }
  save.deeds = { ...raw, v: HIDDEN_DEEDS.v, picks, counts, hints, felt: stamps(raw.felt), done: stamps(raw.done), opened: stamps(raw.opened) };
  return save.deeds;
}
export const deedRecord = (save) => (plain(save?.deeds) && save.deeds.v === HIDDEN_DEEDS.v && plain(save.deeds.counts) && plain(save.deeds.done) ? save.deeds : ensureHiddenDeeds(save));
const nowOf = (save) => Math.floor(Math.max(0, Number(save?.playSeconds) || 0));
export const deedCount = (save, id) => whole(deedRecord(save)?.counts?.[id]);
export const deedDone = (save, id) => Object.prototype.hasOwnProperty.call(deedRecord(save)?.done || {}, id);
export const deedFelt = (save, id) => deedDone(save, id) && Object.prototype.hasOwnProperty.call(deedRecord(save)?.felt || {}, id) && !deedOpened(save, id);
export const deedOpened = (save, id) => Object.prototype.hasOwnProperty.call(deedRecord(save)?.opened || {}, id);
// Whether any deed waits on its gate (cheap: the felt map's keys).
export function anyFelt(save) { const D = save?.deeds; if (!plain(D?.felt)) return false; for (const id in D.felt) if (!Object.prototype.hasOwnProperty.call(D.opened || {}, id)) return true; return false; }

// ---------------------------------------------------------------- counting
// One event `on` in family `family`. `live(id)`: whether quest `id`'s ability is still to be found (hidden-deeds-run.ts; a deed
// whose ability is held or earned no longer counts). Returns the deeds that moved past a mark: [{ id, kind: "hint", level } |
// { id, kind: "done" }], or a shared empty list (nothing allocated when nothing happens).
export function deedTally(save, on, family, live = () => true) {
  if (!family) return NONE;
  const picks = deedPicks(save); if (!picks) return NONE;
  let out = NONE;
  for (const id of DEED_IDS) {
    const p = picks[id]; if (!p || p.on !== on || p.family !== family) continue;
    const D = save.deeds; if (Object.prototype.hasOwnProperty.call(D.done, id) || !live(id)) continue;
    const n = Math.min(p.n, whole(D.counts[id]) + 1); D.counts[id] = n;
    if (out === NONE) out = [];
    if (n >= p.n) { D.done[id] = nowOf(save); out.push({ id, kind: "done" }); continue; }
    const said = whole(D.hints[id]), H = HIDDEN_DEEDS.hints;
    if (said < H.length && n >= Math.ceil(H[said] * p.n)) { let level = said; while (level + 1 < H.length && n >= Math.ceil(H[level + 1] * p.n)) level++; D.hints[id] = level + 1; out.push({ id, kind: "hint", level }); } // at most once each; a jump past both says the later one only
  }
  return out;
}
// Marks a done deed felt (its gate not yet met). Returns whether it was newly felt.
export function deedFeel(save, id) { const D = deedRecord(save); if (!D || !Object.prototype.hasOwnProperty.call(D.done, id) || Object.prototype.hasOwnProperty.call(D.felt, id)) return false; D.felt[id] = nowOf(save); return true; }
// Records that the deed opened its quest (or found it already open: `byDeed` false). Returns the record.
export function deedMarkOpened(save, id) { const D = deedRecord(save); if (!D) return null; if (!Object.prototype.hasOwnProperty.call(D.opened, id)) D.opened[id] = nowOf(save); return D; }

// ---------------------------------------------------------------- admission
// Whether a done deed may open its quest now: the deed's gate in place of the giver's, the rest of quests.ts questDue unchanged
// (not opened before, its ability still to be found under the journey's rules, the robot and the far road).
export function deedDue(save, id, tier, classicHas = false) {
  const T = HIDDEN_DEEDS.quests[id]; if (!T || !deedDone(save, id) || deedOpened(save, id)) return false;
  return questDue(save, id, tier, classicHas, T.gate.tier);
}

// ---------------------------------------------------------------- the words of one deed
export const landOf = (family) => REGION_FAMILIES[family]?.name || "the land";
// { name, text, family, land } of the deed picked for quest `id` (named only when it is done: callers check deedDone).
export function deedWords(save, id) {
  const p = (plain(save?.deeds?.picks) ? save.deeds.picks : deedPicks(save))?.[id]; if (!p) return null; const land = landOf(p.family), K = KIND_WORDS[p.on];
  return { name: K.name(land), text: `${cap1(K.text(p.n, land))}.`, family: p.family, land, quest: QUESTS[id]?.title || id };
}
export const deedVoice = (family) => DEED_VOICE[family] || DEED_VOICE.strange;
// The deeds done, for the spider's knowledge and the Journal: [{ id, name, text, quest }] (never one not yet done).
export function deedsKnown(save) {
  const D = save?.deeds; if (!plain(D?.done) || !plain(D?.picks)) return [];
  const out = [];
  for (const id of DEED_IDS) { if (!Object.prototype.hasOwnProperty.call(D.done, id)) continue; const w = deedWords(save, id); if (w) out.push({ id, name: w.name, text: w.text, quest: w.quest }); }
  return out;
}
