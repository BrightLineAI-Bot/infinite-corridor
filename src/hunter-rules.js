// Relic Hunter "Talk", phase 3 (docs/hunter-talk-design.md; Tim, 2026-12-12): the spider's read-only game tools and its own local
// answers. Four tools (HUNTER_TOOLS; Claude tool use in hunter-chat.ts, and the local answer layer below, which runs with no key and
// no network): lookup_rules (an ability, gear, glyph or passive by name, its in-game text from the progression table and STRUCTURED
// interaction facts computed from the real data tables and code), my_build, my_progress and known_lore.
//
// Rules (tests/hunter-chat.test.ts proves them):
//   - read only: no tool writes the save, the settings or the game; they read the save they are given and nothing else;
//   - nothing runs in the game loop: every function here runs only when the chat calls it; the spell presence table is computed once,
//     on the first call, and kept;
//   - deterministic: the same save and question give the same answer (sorted keys, no clock, no randomness);
//   - spoilers: lookup_rules answers fully for what the compendium already shows the player (progression.ts howToPage: owned or
//     open) and says only "not known yet" for anything locked or rumoured; my_progress and known_lore answer only what the player has
//     found (the current step of an open quest, thread pieces already read, creatures already met), at the hint level reached.
//
// "Counts as a lingering field" and "counts as a spell running" are not hand-written: spellPresence() builds, for each spell in
// SPELLS, the runtime its cast leaves (the same shapes spell-cast.ts and game.ts push: a placed effect, a blast, the Shadow Clone, the
// Cripple Vortex aura and its pulses, Orbit Volley's orbs, burst and perfect vortex, the brawler windows) and asks the game's own
// functions (spell-clone.ts ownSpellFx, spellRunning, inOwnField) about it, on a scratch object that stands in for the Game.
// Each phase is judged twice: as it is, and with Aura Shards held (lattice-fields.ts AURA_SHARDS: an aura counts as a field and a
// spell running), so a verdict can say "yes, with Aura Shards" once the player knows of it.
import { PROGRESSION_ROWS, howToPage, progressionState, ROW_BY_ID } from "./progression.js?v=r1445-8a881246b864";
import { SPELLS, APERTURE_SKILLS, APERTURE_BANDS, apertureBand } from "./items.js?v=r1445-8a881246b864";
import { FIELD, FIELD_PASSIVES, AURA_SHARDS, auraNames, DOUBLE_MAJOR } from "./lattice-fields.js?v=r1445-8a881246b864"; // Aura Shards (2026-12-12): its auras and the scratch save that holds it; DOUBLE_MAJOR (2026-12-12): its facts come from its table
import { PYROMANCER } from "./pyromancer.js?v=r1445-8a881246b864"; // Pyromancer (2026-12-12): its facts come from its table
import { NIGHT_HAWK, hawkBands } from "./night-hawk.js?v=r1445-8a881246b864"; // Night Hawk (2026-12-12): its facts come from its table
import { MAGE_MASTER, mageBands } from "./mage-master.js?v=r1445-8a881246b864"; // Mage Master (2026-12-12): its facts come from its table
import { WEAPON_ARTS } from "./weapon-arts.js?v=r1445-8a881246b864"; // Transpose's seal radius (Mage Master's empowered mages)
import { EXTINCTION, extinctionBands } from "./extinction.js?v=r1445-8a881246b864"; // Extinction (2026-12-12): its facts come from its table
import { CRIPPLE } from "./cripple.js?v=r1445-8a881246b864";
import { ARCHITECTS_COMPASS, compassBands } from "./architects-compass.js?v=r1445-8a881246b864"; // the Architect's Compass and Earth Mother (2026-12-12): their facts come from the table // the Cripple cap and tick Extinction changes
import { BREACH } from "./drivers-whip.js?v=r1445-8a881246b864"; // Breach, Extinction's full band
import { BRANCHES, ALT_PASSIVES, NODE_EFFECTS } from "./constellation.js?v=r1445-8a881246b864";
import { ownSpellFx, spellRunning, inOwnField, shadowCloneActive } from "./spell-clone.js?v=r1445-8a881246b864";
import { CRIPPLE_VORTEX } from "./cripple-spells.js?v=r1445-8a881246b864";
import { ORBIT } from "./orbit-volley.js?v=r1445-8a881246b864";
import { latticePassives, TRANSIT_LATTICE } from "./transit-lattice.js?v=r1445-8a881246b864";
import { SLOT_LABELS, SLOT_ORDER } from "./spell-slots.js?v=r1445-8a881246b864";
import { GLYPHS, CHARGE_GLYPH } from "./glyphs.js?v=r1445-8a881246b864";
import { QUESTS, QUEST_IDS, farthest, stepPlace } from "./quests.js?v=r1445-8a881246b864";
import { THREADS, THREAD_ORDER, threadFound, arcanaWhere } from "./threads.js?v=r1445-8a881246b864";
import { robotHeld } from "./crater-gate.js?v=r1445-8a881246b864";
import { deedsKnown, deedCarryWords } from "./hidden-deeds.js?v=r1445-8a881246b864"; // Hidden Deeds: only the deeds done are ever told; deed leads: the field words
import { READINGS, READING_ORDER } from "./lore.js?v=r1445-8a881246b864";
import { watcherKnown } from "./watcher-arc.js?v=r1445-8a881246b864"; // the Watcher's arc (2026-12-13): only the beats met, only the scenes witnessed
import { WORLD_BEASTS } from "./world-beasts.js?v=r1445-8a881246b864";
import { MONSTER_PACK } from "./monster-pack.js?v=r1445-8a881246b864";
import { relaysAwayOf } from "./far-array.js?v=r1445-8a881246b864";
import { milestonesUnderWay } from "./world-routes.js?v=r1445-8a881246b864";

const f = Object.freeze;
export const HUNTER_RULES = f({
  v: 1,
  maxResultChars: 6000, // one tool result, as JSON text
  matches: 4, // lookup_rules: rows returned at most
  minScore: 60, // a fuzzy match below this is no match
  sure: 80, // the local layer answers only at or above this
  near: 20, // rows within this of the best are returned with it (so "Wellspring" gives both Wellspring and Wellspring Ground)
  loreChars: 220, // one thread piece or creature line in known_lore
  lists: 12, // items in any one list (quests, creatures, threads)
  // Hidden Deeds, Part B (Tim, 2026-12-12): quest lines not yet started are told only within this many Aperture bands of the
  // Wayfarer's own (the far road's within half its distance); beyond, the spider's vision is occluded.
  reach: 2, farReach: .5,
});

// ---------------------------------------------------------------- the tools as Claude sees them (byte-stable: cached with the system)
export const HUNTER_TOOLS = f([
  f({ name: "lookup_rules", eager_input_streaming: true,
    description: "Look up a game rule by name: a spell, Aperture skill (discipline), constellation node or its secondary form, Transit Lattice field passive, tool form or weapon art, awakened move, glyph, Echo, weapon, tool, armour, charm or supply. Fuzzy name match. Returns each matching entry's in-game text and structured facts computed from the game's own tables and code: for a spell, whether it leaves a lingering field and whether it counts as a spell running (what the field passives and the 'while a spell is running' passives read); for a passive, what it needs and which spells satisfy it. Give `against` (a second name) to get the direct verdict for the pair, e.g. name 'Cripple Vortex', against 'Wellspring'. Entries Tim has not found yet come back as not known: say nothing of what they do.",
    input_schema: f({ type: "object", additionalProperties: false, required: f(["name"]),
      properties: f({ name: f({ type: "string", minLength: 1, maxLength: 80, description: "The name to look up, as Tim said it." }),
        against: f({ type: "string", minLength: 1, maxLength: 80, description: "Optional second name: the verdict for how the two interact." }) }) }) }),
  f({ name: "my_build", eager_input_streaming: true,
    description: "Tim's build now: equipped weapon, tool, armour and charm (rank, power, glyphs), the spells and skills in slots A to D with their glyphs, the Lattice passives held, the constellation nodes learned and the forms chosen, the Echoes set, level and attributes.",
    input_schema: f({ type: "object", additionalProperties: false, properties: f({}) }) }),
  f({ name: "my_progress", eager_input_streaming: true,
    description: "Tim's progress: open quests with their current step, what the compass is set on (his watches), milestones under way, the Far Array (relays left before the Listener returns or the Mouth moves; only once he has been there), sections explored, crossings cleared, the Deep's record; quest lines still to come within reach (who gives each and what opens it), threads under way with a nudge, and the hidden deeds already done (never one not yet done).",
    input_schema: f({ type: "object", additionalProperties: false, properties: f({}) }) }),
  f({ name: "known_lore", eager_input_streaming: true,
    description: "What Tim has read and met: thread pieces read (their text), readings entered, world beasts and creatures met, and what is written under The Watcher (its Journal lines and the scenes he has seen). Optional `topic` filters by name or words. Only what he has already found.",
    input_schema: f({ type: "object", additionalProperties: false, properties: f({ topic: f({ type: "string", minLength: 1, maxLength: 80, description: "Optional: a name or words to filter by." }) }) }) }),
]);
const TOOL_BY_NAME = f(Object.fromEntries(HUNTER_TOOLS.map((t) => [t.name, t])));

// The schema check the chat runs on every parsed tool input before the tool runs (eager input streaming leaves validation to us).
// Returns null when it holds, else the reason.
export function validateToolInput(name, input) {
  const T = TOOL_BY_NAME[name]; if (!T) return `unknown tool ${String(name).slice(0, 40)}`;
  const S = T.input_schema;
  if (!input || typeof input !== "object" || Array.isArray(input)) return "input is not an object";
  for (const k of S.required || []) if (!(k in input)) return `missing ${k}`;
  for (const k of Object.keys(input)) {
    const P = S.properties[k]; if (!P) { if (S.additionalProperties === false) return `unexpected ${k.slice(0, 30)}`; continue; }
    const v = input[k];
    if (P.type === "string") { if (typeof v !== "string") return `${k} is not a string`; if (P.minLength && v.trim().length < P.minLength) return `${k} is empty`; if (P.maxLength && v.length > P.maxLength) return `${k} is too long`; }
  }
  return null;
}

// ---------------------------------------------------------------- names, fuzzily
// Words a question wraps a name in ("the Wellspring passive"), dropped from either end of the question only; a table name is
// only lower-cased and stripped of punctuation (plainName), so "Ember Form" stays itself.
const STOP = new Set(["the", "a", "an", "my", "your", "our", "its", "passive", "passives", "spell", "spells", "skill", "glyph", "ability"]);
const plainName = (s) => String(s ?? "").toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export function normName(s) {
  const w = plainName(s).split(" ").filter(Boolean);
  while (w.length > 1 && STOP.has(w[0])) w.shift();
  while (w.length > 1 && STOP.has(w[w.length - 1])) w.pop();
  return w.join(" ");
}
function lev(a, b, most) { // edit distance, given up past `most`
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; let low = i; for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); } if (low > most) return most + 1; prev = cur; }
  return prev[b.length];
}
export function nameScore(q, name) {
  const n = plainName(name); if (!q || !n) return 0;
  if (n === q) return 100;
  const typo = Math.max(1, Math.floor(n.length / 7));
  if (q.length >= 4 && lev(q, n, typo) <= typo) return 90;
  if (q.length >= 4 && (n.startsWith(`${q} `) || q.startsWith(`${n} `))) return 85;
  const qt = q.split(" "), nt = n.split(" ");
  if (q.length >= 4 && n.includes(q)) return 72;
  if (qt.every((t) => nt.some((u) => u.startsWith(t) || (t.length >= 5 && lev(t, u, 1) <= 1)))) return qt.length > 1 ? 70 : 64;
  return 0;
}
// Group hints in the question ("the Lattice Wellspring", "constellation Wellspring") favour that group.
const GROUP_HINTS = f([["lattice", ["lattice", "arts"]], ["field", ["lattice"]], ["constellation", ["nodes", "forms", "disciplines"]], ["weapon", ["gear", "arts"]], ["glyph", ["glyphs"]], ["echo", ["echoes"]]]);
// The rows matching a name, best first: [{ row, score }]. Ties keep the table's order (deterministic).
export function findRows(name) {
  const raw = String(name ?? "").toLowerCase(), q = normName(name); if (!q) return [];
  const prefer = GROUP_HINTS.filter(([w]) => new RegExp(`\\b${w}\\b`).test(raw)).flatMap(([, g]) => g);
  const qq = prefer.length ? normName(raw.replace(/\b(lattice|field|constellation|weapon|glyph|echo)\b/g, " ")) || q : q;
  const out = [];
  for (const row of PROGRESSION_ROWS) { let s = nameScore(qq, row.name); if (s < HUNTER_RULES.minScore) continue; if (prefer.includes(row.group)) s += 5; out.push({ row, score: s }); }
  out.sort((a, b) => b.score - a.score);
  if (!out.length) return out;
  const best = out[0].score; return out.filter((m) => m.score >= best - HUNTER_RULES.near).slice(0, HUNTER_RULES.matches);
}

// ---------------------------------------------------------------- what each spell leaves in play (computed with the game's own code)
const PLAYER_AT = f({ x: .5, y: .45 }); // the Wayfarer's centre for a player at 0, 0 (spell-clone.ts inOwnField)
// The runtime a cast leaves, by the same dispatch spell-cast.ts castSpellEffect uses. Each phase: { what, state } where state is laid
// onto a scratch Game: `effects` (the shapes spell-cast.ts and game.ts push), or the Game fields the spell sets.
function castPhases(id) {
  const S = SPELLS[id], fx = (extra) => ({ id: "spell-1", kind: id, x: PLAYER_AT.x, y: PLAYER_AT.y, life: S.lifetime, radius: S.radius, pulse: S.pulse, glyphHost: "spell", glyphSpell: id, ...extra });
  if (id === "shadow-clone") return [{ what: "the Shadow Clone while it lasts", state: { shadowClone: { until: 1 } } }];
  if (S.brawler) {
    if (S.imbue) return [{ what: "Imbue Weapon's window", state: { imbueUntil: 1 } }];
    if (S.essence) return [{ what: "Essence Walk's window", state: { essenceUntil: 1 } }];
    if (S.pact) return [{ what: "Heavenly Pact's window", state: { pactUntil: 1 } }];
    if (id === "aegis") return [{ what: "the Aegis while it holds", state: { aegisUntil: 1 } }];
    return [{ what: `${S.name}'s window`, state: { boxingUntil: 1 } }];
  }
  if (id === "orbit-volley") return [
    { what: "the orbs gathering round you", state: { orbit: { start: 0 } } },
    { what: "the ball's burst", state: { effects: [fx({ life: .3 })] } },
    { what: "the vortex a perfect launch leaves", state: { effects: [fx({ id: "spell-1-vortex", kind: "gravity-well", radius: ORBIT.vortex.radius, life: ORBIT.vortex.life })] } }];
  if (id === "fire-burst" || S.kneecap) return [{ what: `${S.name}'s burst where it lands`, state: { effects: [fx({ id: "blast-1", kind: "rift-blast", life: .32 })] } }];
  if (S.vortex) return [
    { what: "the aura that moves with you (between pulses)", state: { crippleVortex: { left: CRIPPLE_VORTEX.duration, radius: CRIPPLE_VORTEX.radius } } },
    { what: "a pulse of the aura", state: { crippleVortex: { left: CRIPPLE_VORTEX.duration, radius: CRIPPLE_VORTEX.radius }, effects: [fx({ kind: "cripple-vortex", vortexPulse: true, life: CRIPPLE_VORTEX.trickle.life, radius: CRIPPLE_VORTEX.radius })] } }];
  return [{ what: `the ${S.name} itself, where it lands`, state: { effects: [fx({})] } }];
}
// Aura Shards held (lattice-fields.ts AURA_SHARDS): the scratch Game's save, a Lattice open (transit-lattice.ts latticeOpen) that holds
// it, so spell-clone.ts ownAura answers as it would in play. Built once, frozen; it is never the player's save.
const AURA_KEY = `field:${AURA_SHARDS.id}`;
const AURA_SAVE = f({ perception: f({ aperture: APERTURE_BANDS[TRANSIT_LATTICE.openTier].threshold }), farArray: f({ listeners: TRANSIT_LATTICE.openListeners }), lattice: f({ passives: f([AURA_KEY]) }) });
function judge(state, shards = false) {
  const g = { effects: [], player: { x: 0, y: 0, hp: 1 }, lastUpdateNow: 0, aegisUntil: 0, boxingUntil: 0, orbit: null, shadowClone: null, ...state, save: shards ? AURA_SAVE : null };
  g.ownSpellFx = (lingering = false) => ownSpellFx(g, lingering); g.shadowCloneActive = (now) => shadowCloneActive(g, now);
  return { field: inOwnField(g), running: spellRunning(g, 0) };
}
let PRESENCE = null;
// { [spellId]: { name, lifetime, field (some phase is a lingering field), running (some phase counts as a spell running), phases,
//   aura (an Aura Shards aura), fieldWithAuraShards, runningWithAuraShards (the same, judged with Aura Shards held) } }
export function spellPresence() {
  if (PRESENCE) return PRESENCE;
  const out = {};
  for (const id of Object.keys(SPELLS)) {
    const phases = castPhases(id).map((p) => { const w = judge(p.state, true); return f({ what: p.what, ...judge(p.state), fieldWithAuraShards: w.field, runningWithAuraShards: w.running }); });
    out[id] = f({ id, name: SPELLS[id].name, lifetime: SPELLS[id].lifetime, field: phases.some((p) => p.field), running: phases.some((p) => p.running), phases: f(phases),
      aura: Object.hasOwn(AURA_SHARDS.auras, id), fieldWithAuraShards: phases.some((p) => p.fieldWithAuraShards), runningWithAuraShards: phases.some((p) => p.runningWithAuraShards) });
  }
  return (PRESENCE = f(out));
}
// What the condition-bound passives read (game.ts: Sanctum and Wellspring Ground through inOwnField, Drift Field through
// ownSpellFx(true); Charged Air and Spellblade through spellRunning). The others need no spell in play.
export const PASSIVE_NEEDS = f({
  sanctum: "field", wellspring: "field", "drift-field": "field", "charged-air": "running", spellblade: "running",
});
const NEED_TEXT = f({ field: "you standing inside one of your own lingering spell fields", running: "one of your spells running (in play)" });
// Aura Shards: the passives an aura satisfies with it held. Drift Field drags placed fields (game.ts reads ownSpellFx(true), not
// inOwnField): an aura already goes with her, so it gains nothing there.
const AURA_SKIPS = f(["drift-field"]);
const auraCounts = (P, key) => !AURA_SKIPS.includes(key) && !!P[`${PASSIVE_NEEDS[key]}WithAuraShards`];
// Whether the player has Aura Shards in view (the compendium shows it: owned or open), and whether it is held now. Never a spoiler:
// a fact or verdict names Aura Shards only when it is known.
const auraKnown = (save) => !!save && KNOWN.has(progressionState(save, ROW_BY_ID[AURA_KEY]));
const auraHeld = (save) => latticePassives(save).includes(AURA_KEY);
const AURA_MAKES = f({ field: "one of your own lingering spells, centred on you (you are always inside it)", running: "a spell running while it lasts" });
// What Wellspring Ground speeds (game.ts, the Wellspring Ground tick): every spell and Aperture skill cooldown, the weapon's and
// the tool's readiness and the Corridor Golem's.
const SPEEDS = f({ wellspring: "your spells' and Aperture skills' recovery, your weapon's and tool's readiness, and the Corridor Golem's" });
function fieldFacts(key, save = null) {
  const P = FIELD_PASSIVES[key], need = PASSIVE_NEEDS[key]; if (!P) return null;
  if (!need) return { needs: "nothing in play: it works in every fight" };
  const pres = Object.values(spellPresence()), yes = pres.filter((s) => s[need]).map((s) => s.name), no = pres.filter((s) => !s[need]).map((s) => s.name);
  const partial = pres.filter((s) => s[need] && s.phases.some((p) => !p[need])).map((s) => `${s.name}: only ${s.phases.filter((p) => p[need]).map((p) => p.what).join(", ")}`);
  return { needs: NEED_TEXT[need], ...(need === "field" ? { minLifetimeSeconds: FIELD.minLife } : {}), spellsThatCount: yes, spellsThatDoNot: no, ...(partial.length ? { onlyPartly: partial } : {}),
    ...(P.rate ? { rate: `${Math.round(P.rate * 100)}% faster`, speeds: SPEEDS[key] || "" } : {}),
    ...(auraKnown(save) ? { withAuraShards: AURA_SKIPS.includes(key) ? `nothing more: ${P.name} drags placed fields, and an aura already goes with you` : { alsoCount: pres.filter((s) => !s[need] && auraCounts(s, key)).map((s) => s.name), held: auraHeld(save) } } : {}) };
}
// Aura Shards (lattice-fields.ts AURA_SHARDS): what counts as an aura and what it changes, from its table and the presence table.
export function auraShardsFacts() {
  const pres = spellPresence(), name = (id) => SPELLS[id]?.name || id;
  return {
    needs: "nothing in play itself: it changes what counts as one of your lingering spells and as a spell running",
    auras: Object.entries(AURA_SHARDS.auras).map(([id, A]) => ({ name: name(id), why: A.why, fieldRadiusTiles: A.radius })),
    notAuras: Object.entries(AURA_SHARDS.notAuras).map(([id, why]) => `${name(id)}: ${why}`),
    asField: `while it lasts, each aura is one of your own lingering spells centred on you, so you always stand inside it: ${Object.keys(PASSIVE_NEEDS).filter((k) => PASSIVE_NEEDS[k] === "field" && !AURA_SKIPS.includes(k)).map((k) => FIELD_PASSIVES[k].name).join(" and ")} work with it`,
    asSpellRunning: `while it lasts, each aura counts as a spell running: ${Object.keys(PASSIVE_NEEDS).filter((k) => PASSIVE_NEEDS[k] === "running").map((k) => FIELD_PASSIVES[k].name).join(" and ")} work with it`,
    driftField: "unchanged: it drags placed fields, and an aura already goes with you",
    pulses: "no passive adds pulses or Echoes to lingering spells, so there is nothing more to pass on; Cripple Vortex's pulses already take the Echo glyphs in its own sockets",
    spellsThatGainAField: Object.values(pres).filter((s) => !s.field && s.fieldWithAuraShards).map((s) => s.name),
    spellsThatGainSpellRunning: Object.values(pres).filter((s) => !s.running && s.runningWithAuraShards).map((s) => s.name),
  };
}
function auraShardsPair(other, save) {
  const [ok, ak] = other.own, key = other.id.split(":").slice(1).join(":");
  if (ok === "spell") {
    const P = spellPresence()[ak], S = other.name; if (!P) return null;
    if (P.aura) return { verdict: "yes", text: `Yes: ${S} is an aura (${AURA_SHARDS.auras[ak].why}); with Aura Shards held it counts as ${AURA_MAKES.field} and as ${AURA_MAKES.running}.${auraHeld(save) ? " You hold Aura Shards now." : ""}` };
    const why = AURA_SHARDS.notAuras[ak];
    return { verdict: "no", text: `No: ${S} is not an aura${why ? ` (${why})` : P.field ? ": it is placed where it lands, and already a lingering field on its own" : ": it is placed where it lands, and too quick to linger"}; Aura Shards leaves it as it is.` };
  }
  if (ok === "field" && PASSIVE_NEEDS[key]) {
    const name = FIELD_PASSIVES[key].name;
    if (AURA_SKIPS.includes(key)) return { verdict: "no", text: `No: ${name} drags your nearest placed lingering spell; an aura already goes with you, so Aura Shards gives it nothing to drag.` };
    return { verdict: "yes", text: `Yes: ${name} needs ${NEED_TEXT[PASSIVE_NEEDS[key]]}; with Aura Shards held, your auras (${auraNames()}) count as ${AURA_MAKES[PASSIVE_NEEDS[key]]}.` };
  }
  return null;
}
const branchOfNode = (id) => Object.entries(BRANCHES).find(([, b]) => [b.mod, ...b.caps, ...(b.extras || [])].some((n) => n.id === id))?.[1] || null;
function nodeFacts(row) {
  const [kind, id] = row.own, alt = kind === "alt", B = branchOfNode(id), eff = alt ? ALT_PASSIVES[id] : NODE_EFFECTS[id];
  if (!B || !eff) return null;
  const skill = APERTURE_SKILLS[B.active]?.name || B.active, out = { branch: B.name, form: alt ? "secondary form (chosen in the Arcanum from Infinite III, or set in a Lattice slot)" : "primary form" };
  if (eff.kind === "while") out.needs = `${skill} active (it works only while ${skill} holds)`;
  else if (eff.kind === "always") out.needs = "nothing: always on once learned";
  else if (eff.kind === "changes") out.needs = `nothing extra: it changes how ${skill} behaves`;
  // Overflow and its secondary form Wellspring (constellation.ts tickConstellation): what each speeds.
  if (id === "overflow") Object.assign(out, alt ? { speeds: `your Aperture skills' recovery (not spells, not ${skill} itself)`, rate: `${Math.round(ALT_PASSIVES.overflow.rate * 100)}% faster`, readsSpells: false } : { speeds: "your spells' recovery", rate: "25% faster", readsSpells: false });
  else out.readsSpells = !!(eff.spells || NODE_EFFECTS[id]?.spells);
  if (id === "glyph-mine" && !alt) out.placement = "the sigil goes where the spell lands (a placed or targeted spell's landing point, e.g. Ember Ring or Grave Sun on the target, Kneecapper's ball); a spell centred on you or with no landing point (Fire Burst, the Aegis, Orbit Volley's gathering) leaves it at your feet, as does a landing point you could not stand on (a wall, chasm, water or lava)";
  return out;
}
function spellFacts(id, save = null) {
  const P = spellPresence()[id]; if (!P) return null;
  const out = { leavesLingeringField: P.field, countsAsSpellRunning: P.running, inPlay: P.phases.map((p) => `${p.what}: ${p.field ? "a lingering field" : "not a lingering field"}, ${p.running ? "counts as a spell running" : "does not count as a spell running"}`) };
  out.withFieldPassives = Object.keys(PASSIVE_NEEDS).filter((k) => FIELD_PASSIVES[k]).map((k) => `${FIELD_PASSIVES[k].name}: ${P[PASSIVE_NEEDS[k]] ? "yes" : "no"}`);
  if (id === "cripple-vortex") out.why = "The aura is not an effect in play: it moves with you (game.crippleVortex), and its pulses are flagged vortexPulse, which the field and spell-running checks leave out (spell-clone.ts ownSpellFx).";
  if (id === "orbit-volley") out.why = "Only the vortex a perfect launch leaves is a lingering field (an effect ending in -vortex); the gathering orbs and the burst count as a spell running only.";
  if (P.aura && auraKnown(save)) out.withAuraShards = { held: auraHeld(save), aura: AURA_SHARDS.auras[id].why, leavesLingeringField: P.fieldWithAuraShards, countsAsSpellRunning: P.runningWithAuraShards,
    withFieldPassives: Object.keys(PASSIVE_NEEDS).filter((k) => FIELD_PASSIVES[k]).map((k) => `${FIELD_PASSIVES[k].name}: ${P[PASSIVE_NEEDS[k]] || auraCounts(P, k) ? "yes" : "no"}`) };
  return out;
}
// Pyromancer (pyromancer.ts PYROMANCER): what it needs and its numbers, straight from the table.
export function pyromancerFacts() {
  const P = PYROMANCER, W = P.swathe, E = P.eruption, C = P.clones;
  return {
    weapon: `${P.weaponName} only: nothing with any other weapon`,
    swathes: { needs: `${P.name} held and the ${P.weaponName} in hand`, laidBy: "every swing at its contact (not Echo copies or the Shadow Clone's)", seconds: W.life, maxAtOnce: W.pool,
      tick: `${Math.round(W.share * 100)}% of a normal hit every ${W.tick} s to each foe standing in it (once a tick however many overlap)`, burn: `the game's Burn: ${Math.round(P.burn.share * 100)}% of the tick each second for ${P.burn.seconds} s` },
    eruption: { needs: `${P.name} and ${P.slamPassive.name} both held, the ${P.weaponName} in hand, and a jump-attack slam landing within ${E.near} tiles of burning ground`, fireThatCounts: `${P.name}'s swathes and the awakened Fissure's lava crack while it burns`,
      radius: E.radius, share: `${E.share}x a normal hit, +${E.perSwathe} for each more piece of fire within the radius, at most ${E.maxShare}x`, consumes: `the fire within ${E.consumeRadius} tiles of the landing` },
    clones: { first: C.branching[0], perFoeInFire: C.branching.slice(1), generations: C.depth, cap: C.cap, share: `${Math.round(C.share * 100)}% of a normal hit, then ${C.genShare.map((g) => `${Math.round(g * 100)}%`).join(", ")} of that by generation`,
      range: C.range, cooldownSeconds: C.cooldown, consumption: P.consume === "every" ? "each clone hit that branches also consumes the fire round its foe" : "only the Wayfarer's slam consumes fire; clone hits do not",
      targeting: "the Wayfarer's locked target first, then the nearest foe not yet struck by the wave, then the nearest at all (a lone boss is struck again); with none, a clone slams where it stands",
      branching: "a foe struck while standing in fire sends the next generation once per generation" },
  };
}
const PYRO_PAIRS = f({ [`echo:${PYROMANCER.slamPassive.id}`]: "slam", "gear:verge-cleaver": "weapon", "awakened:fissure": "crack", "field:lava-slash": "lava-slash" });
function pyromancerPair(other) {
  const P = PYROMANCER, why = PYRO_PAIRS[other.id];
  if (why === "slam") return { verdict: "yes", text: `Yes: with both held and the ${P.weaponName} in hand, a jump-attack slam on or near burning ground erupts and raises ${P.clones.branching[0]} fire clones (a wave of up to ${P.clones.depth} generations).` };
  if (why === "weapon") return { verdict: "yes", text: `Yes: ${P.name} works only with the ${P.weaponName}; every swing lays burning ground.` };
  if (why === "crack") return { verdict: "yes", text: "Yes: the awakened Fissure's lava crack counts as burning ground for the eruption and the clones' waves, and is consumed whole when its fire is consumed." };
  if (why === "lava-slash") return { verdict: "unrelated", text: `Lava Slash is unchanged by ${P.name}; its eruption lays no burning ground.` };
  if (other.own[0] === "gear" && other.own[1] === "primary") return { verdict: "no", text: `No: ${P.name} does nothing with the ${other.name}; it needs the ${P.weaponName}.` };
  return null;
}
// Mage Master (mage-master.ts MAGE_MASTER): what it needs, its ladder and its numbers, straight from the table.
export function mageMasterFacts() {
  const M = MAGE_MASTER, B = M.bands, E = M.empowered, q = Math.max(CHARGE_GLYPH.per, CHARGE_GLYPH.floor / M.breath.span), one = { ...mageBands(q) }, long = Math.round(Math.min(M.breath.longCap, 1 / q) * 100) / 100;
  return {
    weapon: `${M.weaponName} only: nothing with any other weapon`,
    meter: { pips: M.meter.pips, fill: `one pip each ${M.meter.hitsPerPip} Salvage Blade swings that land (not Echo copies or the Shadow Clone's)`, saved: true },
    charge: { arm: "three Attack presses arm it (one charge kept), as every weapon art; then hold Attack", secondsAfterGrace: { small: [0, B.small], medium: [B.small, B.full], full: [B.full, B.max] },
      small: `a release before ${B.small} s: with Transpose held its seal is set as ever, else a burst of magic (${M.small.share}x the mage power within ${M.small.radius} tiles); either way +${Math.round(M.buff.spellDamage * 100)}% magic damage for ${M.buff.seconds} s (+${Math.round(M.buff.transpose * 100)}% with Transpose), and the mages strike ${Math.round(M.buff.mages * 100)}% harder while it lasts`,
      medium: `from ${B.small} s every mage charges with you; a foe touching one takes ${Math.round(M.touch.share * 100)}% of the mage power every ${M.touch.tick} s. Released, each mage lobs a great orb that bursts into a ${M.wave.radius}-tile ring of energy all round, ${M.big.min}x to ${M.big.max}x the mage power by how long you held; with no mage out you hurl one great orb yourself`,
      full: `from ${B.full} s (it releases itself at ${B.max} s): one pip summons a black mage where you stand; with none it fizzles and the charge is kept`,
      perfect: `a full release inside the gold perfect window at the full band's start summons a sublime mage: a red crystal atop its staff, +${Math.round(M.sublime.damage * 100)}% damage on everything it deals; with no mage summoned (gathering pips) the next mage summoned is sublime`,
      fullWithNoMageOut: M.noMageFull === "two" ? `with no mage out it summons ${M.noMage.mages} black mages at once, for at most ${M.noMage.cost} pip (none needed)`
        : `with no mage out and an empty Mage meter it fills ${M.noMage.pips} pips and summons nothing (in place of the fizzle); the next full charges summon as ever` },
    mages: { cap: M.mages.cap, seconds: M.mages.life, extendable: false, replaces: "the oldest", casts: `a magic orb every ${M.mages.cadence} s at your locked target within ${M.mages.range} tiles, else the nearest foe`,
      pylon: `standing within ${M.pylon.radius} tiles of a mage: +${Math.round(M.pylon.spellDamage * 100)}% magic damage for each mage that near (at most +${Math.round(M.pylon.cap * 100)}%) and +${Math.round(M.pylon.damageTaken * 100)}% damage taken; it lingers ${M.pylon.linger} s after you step away (not on top of Transpose's own seal buff)` },
    withEcho: `Echo glyphs in the ${M.weaponName}: every mage orb and every great orb (a mage's or your own) is followed by the blade's Echo copies, at the swing's Echo delays and shares; copies make no copies`,
    withTranspose: { empowered: `a mage standing within the seal's ${WEAPON_ARTS.arts.transpose.radius}-tile radius (summoned in it, or the seal set over it)`, damage: `${E.damage}x`, encumbered: `its hits fill Encumbered (${E.encumber}x their damage)`, pull: `foes pulled ${E.pull} tiles toward the mage`,
      seal: `+${M.seal.grow} tiles of radius for each empowered mage`, buff: `the seal's buff +${Math.round(M.seal.perMage * 100)}% for each, at most +${Math.round(M.seal.cap * 100)}%` },
    withGatheredBreath: { bands: `each band comes sooner (one glyph: small to ${r2(one.small)} s, full at ${r2(one.full)} s)`, maxHold: `the full band stays open longer before it releases itself (one glyph: ${long}x, at most ${M.breath.longCap}x; ${r2(one.max)} s)` },
    damage: "magic: grows with Focus and Spell Damage (Transpose's seal included)",
  };
}
const r2 = (v) => Math.round(v * 100) / 100;
const MAGE_PAIRS = f({ "field:transpose": "transpose", "glyph:gathered-breath": "breath", "gear:salvage-blade": "weapon", "awakened:spell-runes": "runes" });
function mageMasterPair(other) {
  const M = MAGE_MASTER, why = MAGE_PAIRS[other.id];
  if (why === "transpose") return { verdict: "yes", text: `Yes: with both held the small charge sets Transpose's seal and a stronger buff (+${Math.round(M.buff.transpose * 100)}%), and every mage standing in the seal is empowered: ${M.empowered.damage}x damage, Encumbered and a pull, the seal grows and its buff rises +${Math.round(M.seal.perMage * 100)}% a mage (at most +${Math.round(M.seal.cap * 100)}%).` };
  if (why === "breath") return { verdict: "yes", text: "Yes: Gathered Breath brings Mage Master's charge bands sooner and holds the full band open longer before it releases itself." };
  if (why === "weapon") return { verdict: "yes", text: `Yes: Mage Master works only with the ${M.weaponName}; its swings fill the Mage meter and its charge commands the mages.` };
  if (why === "runes") return { verdict: "unrelated", text: "Spell runes are unchanged by Mage Master; the mages' orbs are not spells and do not detonate runes." };
  if (other.own[0] === "gear" && other.own[1] === "primary") return { verdict: "no", text: `No: Mage Master does nothing with the ${other.name}; it needs the ${M.weaponName}.` };
  return null;
}
// Extinction (extinction.ts EXTINCTION): what it needs, the doubled cap, its ladder and its numbers, straight from the tables.
export function extinctionFacts() {
  const E = EXTINCTION, B = E.bands, L = E.lunge, W = E.wraiths, q = Math.max(CHARGE_GLYPH.per, CHARGE_GLYPH.floor / E.breath.span), one = { ...extinctionBands(q) };
  return {
    weapon: `${E.weaponName} only: nothing with any other weapon`,
    crippleCap: { multiplier: E.capMul, ordinary: CRIPPLE.stacks.ordinary * E.capMul, elite: CRIPPLE.stacks.elite * E.capMul, boss: CRIPPLE.stacks.boss * E.capMul, without: CRIPPLE.stacks.ordinary,
      text: `while it is held with the ${E.weaponName} in hand, a foe carries up to ${E.capMul}x the Cripple stacks (every source: lashes, Cripple clones, Kneecapper, Cripple Vortex, mites)` },
    charge: { arm: "three Attack presses arm it (one charge kept), as every weapon art; then hold Attack", secondsAfterGrace: { small: [0, B.small], medium: [B.small, B.full], full: [B.full, B.max] },
      small: `Wraith Lunge: a wraith bursts from you and dashes ${L.range} tiles along your aim (walls stop it), chopping the first foe it meets, or the nearest within ${L.chop} tile where it ends, for ${L.share}x a hit of the whip and ${L.stacks} Cripple stacks`,
      medium: `Wraith Mode for ${E.mode.seconds} s: every foe's Cripple ticks ${E.mode.tickRate}x as often (every ${CRIPPLE.tick / E.mode.tickRate} s in place of ${CRIPPLE.tick} s); it cannot be extended while it lasts, and entering it again refreshes it to ${E.mode.seconds} s`,
      full: `from ${B.full} s (it releases itself at ${B.max} s): Breach the Multiverse fires as its own art does (the perfect release's ${E.full.share}x), and ${W.count} wraiths fly out of the burst; each slashes ${W.slashes} different foes in turn (the nearest it has not struck) for ${Math.round(W.share * 100)}% of a hit and ${W.stacks} Cripple stacks a slash, then dissipates. Nothing crippled near and no foe to hunt: the charge is kept` },
    wraiths: { most: E.pool, saved: false, wraithMode: { seconds: E.mode.seconds, tickRate: E.mode.tickRate, extendable: false, saved: true } },
    withGatheredBreath: { bands: `each band comes sooner (one glyph: medium from ${r2(one.small)} s, full at ${r2(one.full)} s)` },
    damage: "physical: grows with Finesse, as the whip; the stacks are the whip's own strength",
  };
}
const EXT_PAIRS = f({ "field:breach": "breach", "spell:cripple-vortex": "vortex", "field:aura-shards": "shards", "spell:kneecapper": "cripple", "awakened:cripple-clones": "cripple", "gear:drivers-whip": "weapon", "glyph:gathered-breath": "breath" });
function extinctionPair(other) {
  const E = EXTINCTION, why = EXT_PAIRS[other.id];
  if (why === "breach") return { verdict: "yes", text: `Yes: Extinction's full charge fires ${BREACH.name} (held or not) and looses ${E.wraiths.count} wraiths that spread Cripple; with twice the stacks to cash in, each Breach blast is bigger (its blast grows with every stack it spends).` };
  if (why === "vortex") return { verdict: "yes", text: `Yes: Cripple Vortex's stacks count toward Extinction's doubled cap, and in Wraith Mode their Cripple ticks ${E.mode.tickRate}x as often, so its leech feeds faster. Its damage softening is unchanged (it is full at the plain cap).` };
  if (why === "shards") return { verdict: "unrelated", text: "Wraith Mode is not a spell and not an aura spell: Aura Shards does not make it a field. Cripple Vortex, with Aura Shards, is one, and its stacks still stack to Extinction's doubled cap." };
  if (why === "cripple") return { verdict: "yes", text: `Yes: its Cripple stacks count toward Extinction's doubled cap (${CRIPPLE.stacks.ordinary * E.capMul}) while the ${E.weaponName} is in hand, and tick ${E.mode.tickRate}x as fast in Wraith Mode.` };
  if (why === "weapon") return { verdict: "yes", text: `Yes: Extinction works only with the ${E.weaponName}; its charge looses the wraiths.` };
  if (why === "breath") return { verdict: "yes", text: "Yes: Gathered Breath brings Extinction's charge bands sooner." };
  if (other.own[0] === "gear" && other.own[1] === "primary") return { verdict: "no", text: `No: Extinction does nothing with the ${other.name}; it needs the ${E.weaponName}.` };
  return null;
}
// The Architect's Compass and Earth Mother (architects-compass.ts ARCHITECTS_COMPASS): the weapon's ladder and the passive's
// changes, straight from the table.
export function compassFacts() {
  const C = ARCHITECTS_COMPASS, q = Math.max(CHARGE_GLYPH.per, CHARGE_GLYPH.floor / C.breath.span), one = { ...compassBands(q) }, B = C.bands, W = C.worm;
  return {
    scaling: "Focus + Finesse", damage: "physical (stone)",
    tap: `Raise: a stone block bursts up under your target (${C.tap.share}x a hit, ${C.tap.splash}x splash within ${C.tap.splashRadius} tiles) and the compass slashes in front of you (${C.tap.slash}x). Blocks stand ${C.block.life} s, at most ${C.block.cap} (the oldest sinks first)`,
    standing: `blocks are raised ground one level up: jump onto one, walk across them; a jump onto a Great Spire rides it up ${C.spire.height} levels. When one sinks under you, or you step off, you are lowered gently: never fall damage, never a death`,
    charge: { arm: `small and medium need no arming; only the full band does: ${C.arm.presses} taps arm it (one charge kept), and a full release spends it. Unarmed, the hold stays in the medium band`, secondsAfterGrace: { small: [0, B.small], medium: [B.small, B.full], full: [B.full, B.max] },
      small: `Tile Volley: the top tile of every standing block flies at your target, piercing (${C.volley.share}x each, once a foe a tile); the blocks stay`,
      medium: `Great Spire: a ${C.spire.height}-block spire under your target (${C.spire.share}x), pulsing ${C.spire.pulse.share}x within ${C.spire.pulse.radius} tiles every ${C.spire.pulse.every} s for ${C.spire.life} s; at most ${C.spire.cap}`,
      full: `Upheaval and the Engine Worm: the ground heaves (${C.upheaval.share}x within ${C.upheaval.radius} tiles), a worm thrashes (${W.thrashShare}x every ${W.thrashTick} s), rears and sweeps a beam (${W.beamShare}x every ${W.beamTick} s, ${W.beamRange} tiles), then collapses and ${W.cables} cables whip outward (${W.cableShare}x each foe they cross). At most ${W.cap} worms` },
    awakened: `every ${C.awakened.every}rd tap the blocks' top tiles spin ${C.awakened.seconds} s, grinding ${C.awakened.share}x every ${C.awakened.tick} s within ${C.awakened.radius} tiles`,
    withGatheredBreath: { bands: `each band comes sooner (one glyph: medium from ${r2(one.small)} s, full at ${r2(one.full)} s)` },
    saved: "nothing it raises is saved: blocks, spires and worms are gone on a reload or a new area",
  };
}
export function earthMotherFacts() {
  const C = ARCHITECTS_COMPASS, E = C.earthMother;
  return {
    weapon: `${C.name} only: nothing with any other weapon`,
    spire: `the Great Spire is a great tree; for ${E.seeds.seconds} s it rains seeds (one every ${E.seeds.every} s within ${E.seeds.radius} tiles) that burst for ${E.seeds.share}x within ${E.seeds.burst} tile, beside its pulse`,
    awakened: `the spinning tiles fling ${E.rocks.count} rocks in a ring every ${E.rocks.every} s (${E.rocks.share}x the first foe each meets, ${E.rocks.range} tiles)`,
    worm: `the Engine Worm is overgrown; its collapse bursts ${E.roots.count} thorned roots with the cables (${E.roots.share}x), each leaving a briar patch where it ends: ${E.briars.share}x every ${E.briars.tick} s and slowed to ${Math.round(E.briars.slow * 100)}% for ${E.briars.life} s`,
    tileVolley: "unchanged",
  };
}
const COMPASS_PAIRS = f({ "gear:architects-compass": "weapon", "glyph:gathered-breath": "breath", "awakened:grinding-tiles": "awake" });
function earthMotherPair(other) {
  const C = ARCHITECTS_COMPASS, why = COMPASS_PAIRS[other.id];
  if (why === "weapon") return { verdict: "yes", text: `Yes: Earth Mother works only with the ${C.name}: its spire becomes a seed-raining tree and its worm takes root.` };
  if (why === "awake") return { verdict: "yes", text: "Yes: with Earth Mother the awakened spinning tiles also fling rocks in a ring." };
  if (why === "breath") return { verdict: "unrelated", text: "Gathered Breath brings the compass's bands sooner; Earth Mother is unchanged by it." };
  if (other.own[0] === "gear" && other.own[1] === "primary") return { verdict: "no", text: `No: Earth Mother does nothing with the ${other.name}; it needs the ${C.name}.` };
  return null;
}
// Night Hawk (night-hawk.ts NIGHT_HAWK): what it needs, its birds, its ladder and its numbers, straight from the table.
export function nightHawkFacts() {
  const H = NIGHT_HAWK, B = H.bands, S = H.shield, V = H.volley, T = H.tornado, q = Math.max(CHARGE_GLYPH.per, CHARGE_GLYPH.floor / H.breath.span), one = { ...hawkBands(q) };
  return {
    weapon: `${H.weaponName} only: nothing with any other weapon`,
    blackbirds: { perCut: 1, share: `${Math.round(H.dive.share * 100)}% of the cut`, inFlight: H.dive.cap, target: `the first foe the cut strikes, else your locked target within ${H.dive.range} tiles, else the nearest foe ahead within it`,
      echo: "an Echo copy's cuts each send a bird too, at the copy's share (a copy lands as its own attack); the Shadow Clone's swings send none" },
    charge: { arm: "three Attack presses arm it (one charge kept), as every weapon art; then hold Attack", spends: "every band spends the stored charge: re-arm between releases",
      secondsAfterGrace: { small: [0, B.small], medium: [B.small, B.full], full: [B.full, B.max] },
      small: `the Wind Vortex for ${S.seconds} s: ${Math.round(S.reduction * 100)}% less damage taken`,
      medium: `the Blackbird Volley: ${V.count} birds in a staggered rank ${V.width} tiles wide, ${V.range} tiles forward, piercing every foe (each once a bird), ${V.min}x to ${V.max}x a hit by how far through the band`,
      full: `the Tornado Flock: ${T.birds} birds from four directions circle ${T.radius + T.grow} tiles round you for ${T.linger} s, striking every foe inside for ${Math.round(T.share * 100)}% of a hit every ${T.tick} s, then scatter outward (${Math.round(T.scatter.share * 100)}% of a hit on each foe a bird passes); with Blade Stream held its storm fires as ever, ${T.grow} tile wider, else the flock circles where you stand` },
    windVortex: { seconds: S.seconds, reduction: S.reduction, store: `everything it prevents and ${Math.round(S.through * 100)}% of what still lands, at most ${Math.round(S.storeCap * 100)}% of your maximum health`,
      channel: `each of your own dagger cuts that strikes channels ${Math.round(S.channel.share * 100)}% of the store into the foe as bonus damage, at most ${S.channel.cap}x that cut, draining the store (Echo copies do not)`, saved: true },
    withWindVortex: `a full release while the Wind Vortex is up: the flock follows you for ${T.shielded.linger} s and strikes ${T.shielded.damage}x harder (its scatter too)`,
    withBladeStream: "the full band fires Blade Stream's storm (a perfect release's share), widened while the flock circles; awakened daggers throw their ring of blades",
    withGatheredBreath: { bands: `each band comes sooner (one glyph: small to ${r2(one.small)} s, full at ${r2(one.full)} s)` },
    damage: "physical: grows with Might, as the daggers' hits do",
  };
}
const HAWK_PAIRS = f({ "field:blade-stream": "stream", "glyph:gathered-breath": "breath", "gear:fourfold-daggers": "weapon", "glyph:echo": "echo" });
function nightHawkPair(other) {
  const H = NIGHT_HAWK, why = HAWK_PAIRS[other.id];
  if (why === "stream") return { verdict: "yes", text: `Yes: with Blade Stream held, Night Hawk's full release fires the blade storm and the tornado flock circles it, ${H.tornado.grow} tile wider.` };
  if (why === "breath") return { verdict: "yes", text: "Yes: Gathered Breath brings Night Hawk's charge bands sooner and holds the full band open longer." };
  if (why === "weapon") return { verdict: "yes", text: `Yes: Night Hawk works only with the ${H.weaponName}; each cut sends a blackbird and its charge runs the ladder.` };
  if (why === "echo") return { verdict: "yes", text: "Yes: each Echo copy of a dagger swing sends its own blackbirds, at the copy's share." };
  if (other.own[0] === "gear" && other.own[1] === "primary") return { verdict: "no", text: `No: Night Hawk does nothing with the ${other.name}; it needs the ${H.weaponName}.` };
  return null;
}
// Double Major (lattice-fields.ts DOUBLE_MAJOR; constellation.ts makeRoomForSkill, settleDoubleMajor): its rules, from the table.
export function doubleMajorFacts() {
  const D = DOUBLE_MAJOR;
  return {
    maxActive: D.maxActive, withoutIt: 1, skills: `Aperture skills (${Object.values(APERTURE_SKILLS).filter((k) => k.duration > 0).map((k) => k.name).join(", ")}); spells are not skills and are unchanged`,
    third: "using a third skill while two hold ends the older of the two (it ends as if its time had run out: its end effects fire, such as Ember Form's Cinder Heart blast); recasting either of the two refreshes it and keeps the other",
    independent: "each skill keeps its own timer, rank, cooldown and cost; their bonuses add",
    whilePassives: "a constellation passive that works while a skill holds (Wellspring and Overflow while Force Channel holds, Ember Skin, Sanctuary and the rest) works when that skill is either of the two",
    setAside: "set Double Major aside while two hold and the newer one ends; the older stays",
  };
}
const whileNode = (row) => (row.own[0] === "node" || row.own[0] === "alt") && (row.own[0] === "alt" ? ALT_PASSIVES[row.own[1]] : NODE_EFFECTS[row.own[1]])?.kind === "while";
function doubleMajorPair(other) {
  if (whileNode(other)) { const B = branchOfNode(other.own[1]), skill = APERTURE_SKILLS[B?.active]?.name || "its skill"; return { verdict: "yes", text: `Yes: ${other.name} works while ${skill} holds, and with Double Major ${skill} may be either of your two active skills.` }; }
  if (other.own[0] === "skill" && APERTURE_SKILLS[other.own[1]]?.duration > 0) return { verdict: "yes", text: `Yes: with Double Major ${other.name} can hold beside one other skill (${DOUBLE_MAJOR.maxActive} at once).` };
  return null;
}
export function rowFacts(row, save = null) { // save: what the player has in view (Aura Shards is named only once known)
  if (row.id === DOUBLE_MAJOR.field) return doubleMajorFacts();
  const [kind, a] = row.own, key = row.id.split(":").slice(1).join(":");
  if (row.id === PYROMANCER.field) return pyromancerFacts();
  if (row.id === MAGE_MASTER.field) return mageMasterFacts();
  if (row.id === EXTINCTION.field) return extinctionFacts();
  if (row.id === ARCHITECTS_COMPASS.field) return earthMotherFacts();
  if (row.id === "gear:architects-compass") return compassFacts();
  if (row.id === NIGHT_HAWK.field) return nightHawkFacts();
  if (row.id === AURA_KEY) return auraShardsFacts();
  if (kind === "spell") return spellFacts(a, save);
  if (kind === "field" && FIELD_PASSIVES[key]) return fieldFacts(key, save);
  if (kind === "node" || kind === "alt") return nodeFacts(row);
  return null;
}
// The verdict for a pair, from the structured facts: { verdict: "yes" | "no" | "unrelated" | "unknown", text }.
// `save` (optional): with Aura Shards known, a spell that counts only with it gets "yes, with Aura Shards" (or "yes" while held).
export function pairVerdict(a, b, save = null) {
  { const sh = [a, b].find((r) => r.id === AURA_KEY), other = sh === a ? b : a; if (sh && other !== sh) { const v = auraShardsPair(other, save); if (v) return v; } }
  { const pyro = [a, b].find((r) => r.id === PYROMANCER.field), other = pyro === a ? b : a; if (pyro && other !== pyro) { const v = pyromancerPair(other); if (v) return v; } }
  { const mm = [a, b].find((r) => r.id === MAGE_MASTER.field), other = mm === a ? b : a; if (mm && other !== mm) { const v = mageMasterPair(other); if (v) return v; } }
  { const ex = [a, b].find((r) => r.id === EXTINCTION.field), other = ex === a ? b : a; if (ex && other !== ex) { const v = extinctionPair(other); if (v) return v; } }
  { const em = [a, b].find((r) => r.id === ARCHITECTS_COMPASS.field), other = em === a ? b : a; if (em && other !== em) { const v = earthMotherPair(other); if (v) return v; } }
  { const nh = [a, b].find((r) => r.id === NIGHT_HAWK.field), other = nh === a ? b : a; if (nh && other !== nh) { const v = nightHawkPair(other); if (v) return v; } }
  { const dm = [a, b].find((r) => r.id === DOUBLE_MAJOR.field), other = dm === a ? b : a; if (dm && other !== dm) { const v = doubleMajorPair(other); if (v) return v; } }
  const spell = [a, b].find((r) => r.own[0] === "spell"), other = spell === a ? b : a;
  if (!spell || other === spell) return { verdict: "unknown", text: "No rule in the tables links these two directly." };
  const id = spell.own[1], P = spellPresence()[id], S = spell.name, [ok, ak] = other.own, key = other.id.split(":").slice(1).join(":");
  if (!P) return { verdict: "unknown", text: "No rule in the tables links these two directly." };
  if (ok === "field" && PASSIVE_NEEDS[key]) {
    const need = PASSIVE_NEEDS[key], yes = P[need], name = FIELD_PASSIVES[key].name;
    if (!yes && auraCounts(P, key) && auraKnown(save)) { // Aura Shards (lattice-fields.ts AURA_SHARDS): the aura counts with it held
      const how = `${S} is an aura, and Aura Shards makes it count as ${AURA_MAKES[need]}`;
      if (auraHeld(save)) return { verdict: "yes", text: `Yes: ${name} needs ${NEED_TEXT[need]}; ${how}, and you hold Aura Shards.` };
      return { verdict: "yes, with Aura Shards", text: `Yes, with Aura Shards: ${name} needs ${NEED_TEXT[need]}; ${how}. Without it, no: ${id === "cripple-vortex" ? (need === "field" ? `${S} is an aura that moves with you, not a field, and its pulses do not count.` : `${S}'s aura moves with you and is not counted as a spell in play, nor are its pulses.`) : need === "field" ? `${S} leaves no field.` : `${S} does not count as a spell in play.`}` };
    }
    const why = need === "field"
      ? yes ? `${S} leaves a lingering field (${P.phases.filter((p) => p.field).map((p) => p.what).join("; ")}); stand inside it.` : id === "cripple-vortex" ? `${S} is an aura that moves with you, not a field, and its pulses do not count.` : `${S} is too quick to leave a field (it must hold at least ${FIELD.minLife} s).`
      : yes ? `${S} counts as a spell running (${P.phases.filter((p) => p.running).map((p) => p.what).join("; ")}).` : id === "cripple-vortex" ? `${S}'s aura moves with you and is not counted as a spell in play, nor are its pulses.` : `${S} does not count as a spell in play.`;
    return { verdict: yes ? "yes" : "no", text: `${yes ? "Yes" : "No"}: ${name} needs ${NEED_TEXT[need]}; ${why}` };
  }
  if ((ok === "node" || ok === "alt") && ak === "overflow") {
    const F = nodeFacts(other);
    return ok === "alt" ? { verdict: "unrelated", text: `No: ${other.name} (the constellation's, Force branch) never reads spells. It needs ${F.needs.split(" (")[0]} and speeds ${F.speeds}; casting ${S} neither triggers it nor is sped by it.` }
      : { verdict: "unrelated", text: `${other.name} does not trigger from ${S}: it needs ${F.needs.split(" (")[0]}, and then speeds the recovery of every spell, ${S} included.` };
  }
  return { verdict: "unknown", text: "No rule in the tables links these two directly." };
}

// ---------------------------------------------------------------- the tools
const clip = (s, n) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const whole = (v) => Math.max(0, Math.floor(Number(v) || 0));
const sortedKeys = (o) => (plain(o) ? Object.keys(o).sort() : []);
const KNOWN = new Set(["owned", "open"]);
function entryOf(save, row) {
  const state = progressionState(save, row);
  if (!KNOWN.has(state)) return { name: row.name, known: false, note: "Not found yet: Tim has not come across it. Answer only: My vision is occluded. Never say what it does." };
  const page = howToPage(save, row.id), out = { name: row.name, kind: page?.group || row.group, known: true, yours: state === "owned" };
  for (const [title, text] of page?.sections || []) out[title === "What it does" ? "text" : title === "Controls" ? "controls" : "obtained"] = text;
  const facts = rowFacts(row, save); if (facts) out.facts = facts;
  return out;
}
export function lookupRules(save, input = {}) {
  const found = findRows(input.name);
  if (!found.length) return { matches: [], note: `Nothing in the game's tables is called "${clip(input.name, 60)}".` };
  const out = { matches: found.map((m) => entryOf(save, m.row)) };
  if (input.against) {
    const other = findRows(input.against);
    if (!other.length) out.pair = { note: `Nothing in the game's tables is called "${clip(input.against, 60)}".` };
    else out.pair = other.map((o) => found.slice(0, 2).map((m) => {
      const known = KNOWN.has(progressionState(save, m.row)) && KNOWN.has(progressionState(save, o.row));
      return known ? { a: m.row.name, b: o.row.name, ...pairVerdict(m.row, o.row, save) } : { a: m.row.name, b: o.row.name, verdict: "unknown", text: "One of these is not found yet." };
    })).flat();
  }
  return out;
}
const itemLine = (q) => (plain(q) ? { name: q.name, rank: whole(q.upgradeRank), power: whole(q.power), ...(q.tier ? { tier: q.tier } : {}), ...(q.awakened ? { awakened: true } : {}), glyphs: (Array.isArray(q.glyphs) ? q.glyphs : []).filter(Boolean).map((g) => GLYPHS[g]?.name || g) } : null);
const slotName = (v) => { const [k, id] = String(v || "").split(":"); return k === "spell" ? SPELLS[id]?.name || id : k === "skill" ? APERTURE_SKILLS[id]?.name || id : v ? String(v) : null; };
export function myBuild(save) {
  const eq = plain(save?.equipment) ? save.equipment : {}, ms = plain(save?.magicSkills) ? save.magicSkills : {}, slots = plain(ms.slots) ? ms.slots : {};
  const spellGlyphs = plain(save?.spellGlyphs) ? save.spellGlyphs : {};
  const C = plain(save?.constellation) ? save.constellation : {}, nodes = [];
  for (const id of sortedKeys(C.mods)) if (C.mods[id]) nodes.push(id);
  for (const k of ["caps", "caps2"]) for (const b of sortedKeys(C[k])) if (C[k][b]) nodes.push(C[k][b]);
  const nodeName = (id) => PROGRESSION_ROWS.find((r) => r.id === id)?.name || id, alt = plain(C.alt) ? C.alt : {};
  const lattice = latticePassives(save).map((k) => PROGRESSION_ROWS.find((r) => r.id === k)?.name || k);
  const echoes = Array.isArray(save?.echoes?.equipped) ? save.echoes.equipped.filter(Boolean).map((id) => PROGRESSION_ROWS.find((r) => r.id === `echo:${id}`)?.name || id) : [];
  const learned = sortedKeys(ms.learned).filter((id) => whole(ms.learned[id]) > 0).map((id) => `${APERTURE_SKILLS[id]?.name || id} rank ${whole(ms.learned[id])}`);
  return {
    level: whole(save?.level), attributes: plain(save?.stats) ? Object.fromEntries(sortedKeys(save.stats).map((k) => [k, whole(save.stats[k])])) : {}, maxHealth: whole(save?.maxHp), maxStamina: whole(save?.maxStamina),
    weapon: itemLine(eq[save?.activeWeaponSlot] || eq.primary), tool: itemLine(eq.secondary), armour: itemLine(eq.armor), charm: itemLine(eq.charm),
    slots: SLOT_ORDER.map((q) => { const v = slots[q], g = spellGlyphs[v] || spellGlyphs[String(v).split(":")[1]]; return { slot: SLOT_LABELS[q], holds: slotName(v), ...(Array.isArray(g) && g.some(Boolean) ? { glyphs: g.filter(Boolean).map((x) => GLYPHS[x]?.name || x) } : {}) }; }),
    skillsLearned: learned, latticePassives: lattice, constellation: nodes.map((id) => `${nodeName(id)}${alt[id] && ALT_PASSIVES[id] ? ` (secondary form chosen: ${ALT_PASSIVES[id].name})` : ""}`), echoes,
  };
}
// Hidden Deeds, Part B: the quest lines not yet started whose ability is still to be found, with who gives each and what opens it,
// for the gates within reach (HUNTER_RULES.reach bands of the Wayfarer's own; the far road within half its distance); `beyond`
// counts the rest, of which the spider says only "My vision is occluded." Read only.
function questsAhead(save) {
  const open = plain(save?.quests?.open) ? save.quests.open : {}, tier = APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture || 0)), near = [];
  let beyond = 0;
  for (const id of QUEST_IDS) {
    const Q = QUESTS[id]; if (open[id] || ["owned", "open"].includes(progressionState(save, ROW_BY_ID[Q.ability]))) continue;
    const G = Q.gate, far = Number(G.far) || 0, reach = G.tier <= tier + HUNTER_RULES.reach && (!far || farthest(save) >= far * HUNTER_RULES.farReach) && (!G.robot || robotHeld(save, tier + HUNTER_RULES.reach));
    if (!reach) { beyond++; continue; }
    const needs = [];
    if (G.tier > tier) needs.push(`you reach ${APERTURE_BANDS[G.tier]?.name || `tier ${G.tier}`} (tier ${G.tier})`);
    if (G.robot && !robotHeld(save, tier)) needs.push("the robot is yours");
    if (far && farthest(save) < far) needs.push(`you stand ${far.toLocaleString("en-US")} sections out`);
    const who = Q.giver ? `${Q.giverName} has work for you` : "The far road calls";
    near.push(needs.length ? `${who} once ${needs.join(" and ")}.` : `${who} now; it opens on your next step out.`);
  }
  return { near, beyond };
}
// Threads begun and not finished, each with a gentle nudge where threads.ts can say one (a trail's crossing already found, else the
// stretch its home lies in, as the Arcana card says it). Read only: no search is run here.
function threadNudges(save) {
  const out = [], trails = plain(save?.lore?.trails) ? save.lore.trails : {};
  for (const id of THREAD_ORDER) {
    const T = THREADS[id], n = threadFound(save, id).length; if (!n || n >= T.pieces.length) continue;
    const t = trails[id], where = plain(t) && t.n === n && typeof t.dungeon === "string" ? "the compass can point to the crossing that holds the next" : (() => { try { const w = arcanaWhere(save, id); return w ? `the rest most likely lie ${w}` : ""; } catch { return ""; } })();
    out.push(`"${T.title}": ${n} of ${T.pieces.length} found${where ? `; ${where}` : ""}.`);
  }
  return out;
}
// Deed leads: where a deed-opened quest's step lies, from the section the Wayfarer stands in (in a crossing, the one it opens
// from): "section 12, -4, about 5 sections north-east of you". Read only: the place already saved, never one resolved here.
function placeFromHere(save, id, step) {
  const p = stepPlace(save, id, step.placeOf || step.key); if (!p || p.relaxed || !Number.isInteger(p.rx) || !Number.isInteger(p.ry)) return "";
  const S = plain(save?.session) ? save.session : {}, r = S.area === "dungeon" && plain(S.dungeonReturn) ? S.dungeonReturn : S;
  const dx = p.rx - (Number.isInteger(r.rx) ? r.rx : 0), dy = p.ry - (Number.isInteger(r.ry) ? r.ry : 0), d = Math.max(Math.abs(dx), Math.abs(dy));
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dy && dx ? "-" : ""}${dx < 0 ? "west" : dx > 0 ? "east" : ""}`;
  return `section ${p.rx}, ${p.ry}, ${d ? `about ${d} section${d === 1 ? "" : "s"} ${way} of you` : "the section you stand in"}`;
}
export function myProgress(save) {
  const open = plain(save?.quests?.open) ? save.quests.open : {}, quests = [], done = [];
  for (const id of sortedKeys(open)) { const q = open[id], Q = QUESTS[id]; if (!Q || !plain(q)) continue;
    if (q.state === "done") { done.push(Q.title); continue; } if (q.state !== "open") continue;
    const step = Q.steps.find((s) => !(s.key in (q.steps || {}))), deed = q.by === "deed", where = deed && step ? placeFromHere(save, id, step) : "";
    quests.push({ title: Q.title, from: Q.giverName, step: step ? (deed && deedCarryWords(id).steps?.[step.key]) || step.text : "", ...(where ? { where } : {}) }); }
  const ahead = questsAhead(save), threads = threadNudges(save), deeds = deedsKnown(save).map((d) => `${d.name} (${d.text.replace(/\.$/, "")}), which opened "${d.quest}"`);
  const g = plain(save?.guidance) ? save.guidance : {}, watches = [];
  if (plain(g.follow)) { const fid = String(g.follow.id || ""); watches.push(fid.startsWith("progress:") && QUESTS[fid.slice(9)] ? `the compass follows the quest "${QUESTS[fid.slice(9)].title}"` : `the compass follows a ${String(g.follow.kind || "lead")}`); }
  if (typeof g.pick === "string") watches.push(g.pick.startsWith("seed-hunt:") ? "the compass is set on a seed hunt" : `the compass is set on section ${g.pick.replace(",", ", ")}`);
  if (plain(g.pin)) watches.push(`a pin on the Atlas${Number.isInteger(g.pin.rx) ? ` at ${g.pin.rx}, ${g.pin.ry}` : ""}`);
  const lock = save?.relicHunt?.spider?.lock; if (plain(lock)) watches.push(`the spider's hunt: ${clip(lock.name, 60)}`);
  const leads = Array.isArray(save?.leads?.rumours) ? save.leads.rumours.length : 0;
  const fa = plain(save?.farArray) ? save.farArray : null, met = !!fa && (whole(fa.runs) > 0 || whole(fa.listeners) > 0);
  let explored = 0; if (plain(save?.explored)) for (const _ in save.explored) explored++;
  let cleared = 0; const dg = save?.consequences?.dungeons; if (plain(dg)) for (const id in dg) if (dg[id]?.resolved || dg[id]?.guardianDefeated) cleared++;
  return {
    openQuests: quests.slice(0, HUNTER_RULES.lists), questsDone: done.slice(0, HUNTER_RULES.lists), watches, leadsInJournal: leads,
    questsAhead: ahead.near.slice(0, HUNTER_RULES.lists), ...(ahead.beyond ? { questsBeyond: VOICE.dark } : {}), threadsStarted: threads.slice(0, HUNTER_RULES.lists),
    deedsDone: deeds.slice(0, HUNTER_RULES.lists), deedsNote: "Only deeds already done are listed; of any other deed say only: My vision is occluded.",
    milestones: milestonesUnderWay(save).map((m) => `${m.line}. Something answers at ${m.need.toLocaleString("en-US")}.`).slice(0, HUNTER_RULES.lists),
    farArray: met ? { listenersFelled: whole(fa.listeners), gate: whole(fa.gate), listenerAway: !!fa.quiet, relaysLeft: relaysAwayOf(save, fa), note: fa.quiet ? (fa.moves ? "answer that many relays (restore or sever) and the Mouth moves" : "answer that many relays (restore or sever) and a Listener returns") : "the Listener is at its Mouth" } : { note: "Tim has not reached the Far Array yet: say nothing of it." },
    sectionsExplored: explored, crossingsCleared: cleared, deepestFloor: whole(save?.theDeep?.record),
  };
}
const creatureName = (k) => MONSTER_PACK[k]?.name || WORLD_BEASTS[k]?.name || String(k).replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
export function knownLore(save, input = {}) {
  const topic = input.topic ? String(input.topic).toLowerCase() : "", qn = normName(topic);
  const hit = (...texts) => !qn || texts.some((t) => { const s = String(t || "").toLowerCase(); return s.includes(topic) || normName(s).includes(qn) || nameScore(qn, t) >= HUNTER_RULES.minScore; });
  const threads = [], th = save?.lore?.threads;
  for (const id of sortedKeys(th)) { const T = THREADS[id], n = Array.isArray(th[id]) ? th[id].length : 0; if (!T || !n) continue;
    const pieces = T.pieces.slice(0, Math.min(n, T.pieces.length)), finished = n >= T.pieces.length;
    if (!hit(T.title, ...pieces)) continue;
    threads.push({ title: T.title, read: `${Math.min(n, T.pieces.length)} of ${T.pieces.length}`, pieces: pieces.map((p) => clip(p, HUNTER_RULES.loreChars)), ...(finished ? { ending: clip(T.ending, HUNTER_RULES.loreChars) } : {}) }); }
  const readings = [];
  for (const id of READING_ORDER) { const R = READINGS[id]; if (!save?.lore?.entered?.[id] || !hit(R.name, R.book)) continue; readings.push({ name: R.name, book: R.book, piecesFound: Array.isArray(save.lore.pieces?.[id]) ? save.lore.pieces[id].length : 0 }); }
  const beasts = [], wb = plain(save?.worldBeasts) ? save.worldBeasts : {};
  for (const id of sortedKeys(wb)) { const B = WORLD_BEASTS[id], q = wb[id]; if (!B || !plain(q)) continue; const s = whole(q.slain), e = whole(q.escaped), met = s || e || whole(q.active?.tries) > 0; if (!met || !hit(B.name)) continue; beasts.push({ name: B.name, slain: s, escaped: e }); }
  const creatures = [], cc = save?.codex?.creatures;
  for (const k of sortedKeys(cc)) { if (!cc[k]) continue; const M = MONSTER_PACK[k], name = creatureName(k); if (!hit(name, M?.epithet, M?.lore)) continue; creatures.push(M ? { name, epithet: M.epithet, lore: clip(M.lore, HUNTER_RULES.loreChars) } : { name }); }
  const watcher = [];
  for (const q of watcherKnown(save)) if (hit(q.title, q.journal, q.scene, "watcher")) watcher.push({ title: q.title, ...(q.journal ? { journal: clip(q.journal, HUNTER_RULES.loreChars) } : {}), ...(q.scene ? { scene: clip(q.scene, HUNTER_RULES.loreChars) } : {}) });
  const L = HUNTER_RULES.lists;
  return { topic: input.topic || null, threads: threads.slice(0, L), readings: readings.slice(0, L), worldBeastsMet: beasts.slice(0, L), creaturesMet: creatures.slice(0, L), ...(watcher.length ? { watcher: watcher.slice(0, L) } : {}),
    ...(threads.length + readings.length + beasts.length + creatures.length + watcher.length === 0 ? { note: input.topic ? "Nothing Tim has found matches that topic." : "Tim has found no lore yet." } : {}) };
}
// Runs a tool by name. The input must already have passed validateToolInput. Returns the result as JSON text, bounded.
export function runHunterTool(save, name, input = {}) {
  const r = name === "lookup_rules" ? lookupRules(save, input) : name === "my_build" ? myBuild(save) : name === "my_progress" ? myProgress(save) : name === "known_lore" ? knownLore(save, input) : { error: "unknown tool" };
  const s = JSON.stringify(r);
  return s.length <= HUNTER_RULES.maxResultChars ? s : JSON.stringify({ cut: "the result was too long; this is its start", start: s.slice(0, HUNTER_RULES.maxResultChars - 120) });
}

// ---------------------------------------------------------------- the local answer layer (no key, no network, no cost)
// A small deterministic intent matcher over the same tools. localAnswer(save, text) -> { ok, intent, text } when it can answer
// confidently, else { ok: false, intent } (the chat then offers to ask properly, or says it does not know that one yet).
const Q = f({
  pair: /^(?:so\s+|and\s+)?(?:does|do|can|will|would|is|are)\s+(.+?)\s+(?:trigger|triggers|proc|procs|activate|activates|work with|works with|work for|count for|counts for|count as|counts as|feed|feeds|set off|sets off|benefit from|count toward|count towards|turn on|power)\s+(.+?)\??$/i,
  know: /^(?:what\s+do\s+(?:i|we)\s+know\s+about|what\s+have\s+(?:i|we)\s+(?:learned|learnt|found|read)\s+(?:about|of)|lore\s+(?:about|of|on)|tell\s+me\s+the\s+lore\s+(?:of|about))\s+(.+?)\??$/i,
  what: /^(?:what(?:'s|\s+is|\s+are)|what\s+does|what\s+do|tell\s+me\s+about|explain|how\s+does|how\s+do)\s+(.+?)(?:\s+do|\s+work|\s+does)?\s*\??$/i,
  build: /\b(?:my|our)\s+(?:stats|build|loadout|gear|attributes|equipment|slots)\b|^(?:stats|build|loadout)\??$|\bwhat(?:'s| is| am i)\s+(?:i\s+)?(?:equipped|wearing|using)\b/i,
  relays: /\brelays?\b/i,
  quests: /\b(?:open\s+quests?|my\s+quests?|quests?\s+(?:open|left)|what\s+quests?|which\s+quests?|any\s+quests?)\b|^quests?\??$/i,
  deeds: /\bdeeds?\b/i, // Hidden Deeds: "what deeds", "my deeds", "any hidden deeds?"
});
// The spider's own lines for the local layer and the star charts (the model path, hunter-chat.ts): Tim, 2026-12-12. With no key,
// offline or no connection, and of anything it may not tell or has nothing on, the spider says exactly "My vision is occluded."; the panel may add a small plain hint under it (`hints`).
const VOICE = f({
  unknown: () => "My vision is occluded.", // Tim, 2026-12-12: what the spider may not tell, or has nothing on
  notFromMemory: "I don't know that one from memory.",
  offer: "Shall I consult the star charts?",
  dark: "My vision is occluded.", // Tim, 2026-12-12 (was "The stars are dark to me.")
  hints: f({ nokey: "Add a key in Options → Brass spider.", offline: "No connection." }),
  reading: "Reading the movements…",
});
const sure = (m) => m.length && m[0].score >= HUNTER_RULES.sure;
// The rows a name gives that the local layer may speak of: the best, and any equally strong reading of the same name.
const strong = (m) => m.filter((x) => x.score >= HUNTER_RULES.sure && x.score >= m[0].score - 15);
function answerPair(save, a, b) {
  const A = findRows(a), B = findRows(b); if (!sure(A) || !sure(B)) return null;
  const x = A[0].row; if (!KNOWN.has(progressionState(save, x))) return VOICE.unknown(x.name);
  const ys = strong(B).map((m) => m.row), known = ys.filter((y) => KNOWN.has(progressionState(save, y)));
  if (!known.length) return VOICE.unknown(ys[0].name); // only readings of the name Tim has found are spoken of
  const lines = [];
  for (const y of known) { const v = pairVerdict(x, y, save); if (v.verdict === "unknown") return null; lines.push(v.text); }
  return lines.join(" ");
}
function answerWhat(save, name) {
  const m = findRows(name); if (!sure(m)) return null;
  const all = strong(m).slice(0, 2).map((x) => x.row), rows = all.filter((r) => KNOWN.has(progressionState(save, r))), lines = [];
  if (!rows.length) return VOICE.unknown(all[0].name);
  for (const row of rows) {
    const e = entryOf(save, row); if (!e.text) return null;
    lines.push(`${row.name}${rows.length > 1 ? ` (${e.kind})` : ""}: ${e.text}`);
  }
  return lines.join(" ");
}
function answerBuild(save) {
  const b = myBuild(save), it = (q) => (q ? `${q.name}${q.rank ? ` +${q.rank}` : ""}${q.glyphs.length ? ` (${q.glyphs.join(", ")})` : ""}` : "nothing");
  const slots = b.slots.filter((s) => s.holds).map((s) => `${s.slot} ${s.holds}${s.glyphs ? ` (${s.glyphs.join(", ")})` : ""}`).join(", ");
  const attrs = Object.entries(b.attributes).map(([k, v]) => `${k} ${v}`).join(", ");
  return `Level ${b.level}; ${attrs}. In your hand ${it(b.weapon)}; tool ${it(b.tool)}; armour ${it(b.armour)}${b.charm ? `; charm ${it(b.charm)}` : ""}. Slots: ${slots || "empty"}.${b.latticePassives.length ? ` Lattice: ${b.latticePassives.join(", ")}.` : ""}${b.constellation.length ? ` Constellation: ${b.constellation.join(", ")}.` : ""}`;
}
function answerRelays(save) {
  const p = myProgress(save), F = p.farArray;
  if (!("relaysLeft" in F)) return "We have not reached the Far Array together yet. I know nothing of relays.";
  if (!F.listenerAway) return `The Listener waits at its Mouth now; no relays are owed. ${F.listenersFelled} felled so far.`;
  return `${F.relaysLeft} more relay${F.relaysLeft === 1 ? "" : "s"} to answer (restore or sever), and ${F.note.replace(/^answer that many relays \(restore or sever\) and /, "")}.`;
}
function answerQuests(save) {
  const p = myProgress(save), parts = [];
  parts.push(!p.openQuests.length ? `No open quests just now${p.questsDone.length ? `; we have finished ${p.questsDone.length}` : ""}.` : `${p.openQuests.length} open: ${p.openQuests.map((q) => `"${q.title}"${q.step ? `, next: ${q.step}` : ""}${q.where ? ` (${q.where})` : ""}`).join("; ")}`);
  if (p.threadsStarted.length) parts.push(`Threads under way: ${p.threadsStarted.join(" ")}`);
  if (p.questsAhead.length) parts.push(`Still to come: ${p.questsAhead.join(" ")}`);
  if (p.deedsDone.length) parts.push(`Deeds done: ${p.deedsDone.join("; ")}.`);
  if (p.questsBeyond) parts.push(`Past that, ${VOICE.dark.charAt(0).toLowerCase()}${VOICE.dark.slice(1)}`);
  return parts.join(" ");
}
// Hidden Deeds: the deeds done, by name; of any deed not yet done, nothing (Tim, 2026-12-12).
function answerDeeds(save) {
  const d = deedsKnown(save);
  return d.length ? `Deeds done: ${d.map((x) => `${x.name}, which opened "${x.quest}"`).join("; ")}. Of the rest, ${VOICE.dark.charAt(0).toLowerCase()}${VOICE.dark.slice(1)}` : VOICE.dark;
}
function answerKnow(save, topic) {
  const r = knownLore(save, { topic }), parts = [];
  for (const t of r.threads) parts.push(`${t.title}, ${t.read} read: "${t.pieces[t.pieces.length - 1]}"`);
  for (const b of r.worldBeastsMet) parts.push(`${b.name}: ${b.slain} slain${b.escaped ? `, ${b.escaped} got away` : ""}`);
  for (const c of r.creaturesMet) parts.push(c.lore ? `${c.name}, ${c.epithet}: ${c.lore}` : c.name);
  for (const g of r.readings) parts.push(`${g.name} (${g.book}): ${g.piecesFound} pieces found`);
  if (!parts.length) return null;
  return parts.slice(0, 3).join(" ");
}
export function localAnswer(save, text) {
  const t = String(text ?? "").trim().replace(/\s+/g, " ");
  if (!t) return { ok: false, intent: "empty" };
  const say = (intent, s) => (s ? { ok: true, intent, text: s } : { ok: false, intent });
  let m;
  if ((m = t.match(Q.pair))) return say("pair", answerPair(save, m[1], m[2]));
  if ((m = t.match(Q.know))) return say("lore", answerKnow(save, m[1]));
  if (Q.relays.test(t)) return say("relays", answerRelays(save));
  if (Q.build.test(t)) return say("build", answerBuild(save));
  if (Q.deeds.test(t)) return say("deeds", answerDeeds(save));
  if (Q.quests.test(t)) return say("quests", answerQuests(save));
  if ((m = t.match(Q.what))) return say("what", answerWhat(save, m[1]));
  return { ok: false, intent: "none" };
}
export const LOCAL_VOICE = VOICE;
