// Hidden Deeds on the Game (hidden-deeds.ts holds the table and the rules). Each function takes the Game first, as quest-run.ts and
// relic-hunter-run.ts do; game.ts calls them from the events it already has: deedKill where a foe's fall pays out, deedEvent
// "clear" where a first clear pays out and "chest" where a chest opens, deedArea after an area loads (a section first walked,
// first sailed). quest-run.ts settleQuests calls settleDeeds before the givers' own opening, so a felt deed opens the moment its
// gate is met. Nothing runs per frame: the spider's beat is a short timer relic-hunter-run.ts already ticks (S.deedBeat).
//
// The announcement: a "DEED UNCOVERED" banner (kind "deed", styles.css), the spider's line in the message line and spoken through
// the spider's voice when the player turned it on (main.ts speaks a notice's `say` and game.spiderSay), its beat (a hop and a
// glint, its eye turned toward the first step's place; Reduced Motion: the glint only, relic-hunter-render.ts), the deed named
// under the Journal's "Deeds", the quest's own Journal line, and the compass offered on the spider's card ("Follow it").
import { APERTURE_BANDS, apertureBand } from "./items.js?v=r1435-217542982775";
import { QUESTS, QUEST_RUN_IDS, questState, questOpen, questFollowId, stepPlace, storyWithheld } from "./quests.js?v=r1435-217542982775";
import { exploring, progressionKept } from "./journey-start.js?v=r1435-217542982775";
import { ROW_BY_ID, stateV0 } from "./progression.js?v=r1435-217542982775";
import { openQuest, questCarry, stepText } from "./quest-places.js?v=r1435-217542982775";
import { journalOnce } from "./interactions.js?v=r1435-217542982775";
import { compassChoiceIs } from "./types.js?v=r1435-217542982775";
import { familyAt, notableFoe } from "./region-leads.js?v=r1435-217542982775";
import { aboard, sailable } from "./boats.js?v=r1435-217542982775";
import { mapWidth } from "./tool-kit.js?v=r1435-217542982775";
import { relicRuntime } from "./relic-hunter-run.js?v=r1435-217542982775";
import { HIDDEN_DEEDS, DEED_IDS, DEED_WORDS, deedRecord, deedPicks, deedTally, deedFeel, deedDue, deedDone, deedOpened, deedMarkOpened, deedWords, deedVoice, deedCarryWords } from "./hidden-deeds.js?v=r1435-217542982775";

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const spiderOwned = (game) => !!game.save?.relicHunt?.spider?.owned;
const tierOf = (save) => APERTURE_BANDS.indexOf(apertureBand(save?.perception?.aperture || 0));
// Classic's rules already give quest `id`'s ability (as quest-run.ts settleQuests asks it).
const classicHas = (save, Q) => ["owned", "open"].includes(stateV0(save, ROW_BY_ID[Q.ability]));
// Quest `id`'s ability is still to be found on this journey (a deed for one held, earned or kept no longer counts).
export function deedLive(save, id) {
  const Q = QUESTS[id]; if (!Q?.ability || questState(save, id)?.state === "done") return false;
  if (has(save?.feats?.earned, Q.ability) || progressionKept(save, Q.ability)) return false;
  return exploring(save) ? storyWithheld(save, Q.ability) : !classicHas(save, Q);
}
// Whether any deed not yet done counts event `on` (the cheap test before a family is read).
function waits(save, on) {
  const picks = deedPicks(save); if (!picks) return false; const D = save.deeds;
  for (const id of DEED_IDS) if (picks[id]?.on === on && !has(D.done, id)) return true;
  return false;
}
// The section a deed counts for: in a crossing, the one its door opens from (quest-run.ts questSection).
function hereOf(game) {
  const r = game.area === "dungeon" ? game.save.session?.dungeonReturn : null;
  return { rx: Number.isInteger(r?.rx) ? r.rx : game.rx, ry: Number.isInteger(r?.ry) ? r.ry : game.ry };
}
function familyHere(game) { const h = hereOf(game); return familyAt(game.save, h.rx, h.ry); }

// ---------------------------------------------------------------- the events
// One event `on` (hidden-deeds.ts DEED_ONS) where the Wayfarer is (or in `family`). Returns what moved.
export function deedEvent(game, on, family = undefined) {
  const save = game?.save; if (!save || !waits(save, on)) return null;
  const fam = family === undefined ? familyHere(game) : family; if (!fam) return null;
  const moved = deedTally(save, on, fam, (id) => deedLive(save, id));
  for (const m of moved) { if (m.kind === "hint") deedMurmur(game, m.id, m.level); else deedComplete(game, m.id); }
  return moved.length ? moved : null;
}
// A foe felled (game.ts, beside relicKill): a fight won, an elite or champion felled, a fight won at low health. A kill can raise
// the Aperture, so a felt deed is looked at again.
export function deedKill(game, e) {
  const save = game?.save; if (!save || !e) return;
  const kill = waits(save, "kill"), elite = waits(save, "elite") && !!(e.eliteId || e.elite || notableFoe(e)), p = game.player, most = Number(save.maxHp) || Number(p?.maxHp) || 0;
  const low = waits(save, "lowKill") && most > 0 && Number(p?.hp) > 0 && Number(p.hp) < most * HIDDEN_DEEDS.lowHealth;
  if (kill || elite || low) { const fam = familyHere(game); if (fam) { if (kill) deedEvent(game, "kill", fam); if (elite) deedEvent(game, "elite", fam); if (low) deedEvent(game, "lowKill", fam); } }
  settleDeeds(game);
}
// An area loaded (game.ts, after relicAreaLoaded): a section first walked, or first sailed or swum into.
export function deedArea(game, area) {
  const fresh = game._deedNew === true; game._deedNew = false;
  if (area !== "overworld" || !fresh) return;
  const save = game.save; if (!waits(save, "section") && !waits(save, "sail")) return;
  const fam = familyHere(game); if (!fam) return;
  deedEvent(game, "section", fam);
  if (waits(save, "sail") && (aboard(save) || game.swimming === true || onWater(game))) deedEvent(game, "sail", fam);
}
function onWater(game) { const p = game.player, M = game.map; if (!p || !M?.tiles) return false; const t = M.tiles[Math.floor(p.y + .5) * mapWidth(M, game.area) + Math.floor(p.x + .5)]; return !!t && sailable(t.kind); }

// ---------------------------------------------------------------- what follows
// Done deeds that wait: each opens its quest once its gate is met; one done and not yet felt (a gate not met) is felt. quest-run.ts
// settleQuests runs this before the givers' opening. Returns the quests opened.
export function settleDeeds(game, tier = null) {
  const save = game?.save, D = save?.deeds; if (!D?.done) return [];
  let out = null;
  for (const id of DEED_IDS) {
    if (!has(D.done, id) || has(D.opened, id)) continue;
    const Q = QUESTS[id]; if (tier === null) tier = tierOf(save); // read only when a deed waits (apertureBand copies the bands)
    if (questState(save, id)) { deedMarkOpened(save, id); continue; } // its giver opened it first: nothing more to say
    if (deedDue(save, id, tier, Q.ability ? classicHas(save, Q) : false)) { openByDeed(game, id, has(D.felt, id)); (out ||= []).push(id); }
    else if (deedLive(save, id) && deedFeel(save, id)) feltNotice(game, id);
  }
  return out || [];
}
// A deed just done: its Journal line, then its quest opened (its gate met), felt (not yet), or, opened another way first, the
// deed told for itself.
function deedComplete(game, id) {
  const save = game.save, w = deedWords(save, id); if (!w) return;
  journalOnce(save, `deed:${id}`, `${w.name}. ${w.text}`, DEED_WORDS.journal);
  if (questState(save, id)) { deedMarkOpened(save, id); const V = deedVoice(w.family); announce(game, id, DEED_WORDS.banner, `${w.name} · ${QUESTS[id].title} was already yours to follow`, V.found); return; }
  settleDeeds(game);
}
function feltNotice(game, id) {
  const w = deedWords(game.save, id); if (!w) return; const V = deedVoice(w.family);
  journalOnce(game.save, `deed:${id}`, `${w.name}. ${w.text}`, DEED_WORDS.journal);
  announce(game, id, DEED_WORDS.stirs, spiderOwned(game) ? `the Relic Hunter feels it in ${w.land} · not yet` : `${w.land} · not yet`, V.felt, false);
}
// Opens quest `id` by its deed: the quest's record (quest-places.ts openQuest), `by: "deed"` (the giver's later words know it) and
// `from` the section the Wayfarer stands in now (deed leads: its places are found near here, by the same finders and rules as a
// giver's; a far step keeps its far centre), the banner, the spider, the Journal and the compass offered; then a step at the giver
// with nothing before it (the meal) is carried at once (deedCarry).
export function openByDeed(game, id, ready = false) {
  const save = game.save, Q = QUESTS[id], w = deedWords(save, id); if (!Q || !w) return null;
  const q = openQuest(save, id, { giverAt: game.questGiverAt?.(Q) || null, from: hereOf(game), by: "deed" }); if (!q) return null;
  q.by = "deed"; deedMarkOpened(save, id);
  journalOnce(save, `deed:${id}`, `${w.name}. ${w.text}`, DEED_WORDS.journal);
  journalOnce(save, `quest:${id}:open`, `${Q.title}. Uncovered by a deed in ${w.land}, not by any errand${Q.giver ? `; ${Q.giverName} will hear of it` : ""}. ${Q.steps.map((s) => stepText(save, id, s)).join(" ")}`, "Quests"); // the giver's own opening line shares this key: never written twice
  const V = deedVoice(w.family); announce(game, id, DEED_WORDS.banner, `${w.name} · ${Q.title} · Journal → Quests`, ready ? V.ready : V.found);
  const follow = { kind: "quest", id: questFollowId(id) };
  if (!compassChoiceIs(save.guidance, { follow })) game.relicOffer = { follow, title: DEED_WORDS.banner, detail: Q.title, text: `${Q.title}: the first step waits. Point the compass at it?`, button: DEED_WORDS.follow, at: null };
  carryOne(game, id);
  return q;
}
// Deed leads: the giver's steps of deed-opened quests done in the field (quest-places.ts questCarry), each told with a banner and
// the spider's line (the land's own before it wakes). Runs on quest events only (quest-run.ts questDone, settleQuests), never per
// frame. Returns the quests it completed (quest-run.ts questDone grants them).
export function deedCarry(game) {
  const save = game?.save, open = save?.quests?.open; if (!open) return [];
  let out = null;
  for (const id of QUEST_RUN_IDS) if (open[id]?.by === "deed" && open[id].state === "open" && carryOne(game, id) && !questOpen(save, id)) (out ||= []).push(id);
  return out || [];
}
function carryOne(game, id) {
  const keys = questCarry(game.save, id); if (!keys.length) return false;
  const C = deedCarryWords(id), owned = spiderOwned(game), line = owned ? C.spider : C.alone;
  (game.questNotices ||= []).push({ title: DEED_WORDS.carried, detail: `${QUESTS[id].title} · ${owned ? "the Relic Hunter" : "the land"} takes it to ${QUESTS[id].giverName}`, kind: "deed", ...(owned ? { say: line } : {}) });
  game.message = owned ? DEED_WORDS.says(line) : line;
  if (owned) { const S = relicRuntime(game); S.glow = 1; }
  journalOnce(game.save, `quest:${id}:carried`, line, "Quests");
  return true;
}
// The banner, the spider's line (spoken when its voice is on), and its beat. Before the spider wakes, the land speaks for itself.
function announce(game, id, title, detail, line, beat = true) {
  const owned = spiderOwned(game), V = deedVoice(deedWords(game.save, id)?.family);
  (game.questNotices ||= []).push({ title, detail, kind: "deed", ...(owned ? { say: line } : {}) });
  game.message = owned ? DEED_WORDS.says(line) : V.alone;
  if (owned) spiderBeat(game, id, beat);
}
// The spider's murmur at about half way and nearly there: the message line and its voice, a faint glint; never a banner.
function deedMurmur(game, id, level) {
  if (!spiderOwned(game)) return; const w = deedWords(game.save, id); if (!w) return;
  const line = deedVoice(w.family).murmur[Math.min(level, 1)];
  game.message = DEED_WORDS.murmur(line); (game.spiderSay ||= []).push(line);
  const S = relicRuntime(game); S.glow = Math.max(Number(S.glow) || 0, .6);
}
// The beat: a glint, and (`hop`) a short hop with its eye turned toward the first step's place, for HIDDEN_DEEDS.beat seconds.
function spiderBeat(game, id, hop = true) {
  const S = relicRuntime(game); S.glow = 1; if (!hop) return;
  S.deedBeat = S.deedBeatLen = HIDDEN_DEEDS.beat;
  const Q = QUESTS[id], first = Q?.steps?.[0], at = first ? stepPlace(game.save, id, first.key) : null, r = game.area === "dungeon" ? game.save.session?.dungeonReturn : null;
  const dx = Number.isInteger(at?.rx) ? at.rx - (Number.isInteger(r?.rx) ? r.rx : game.rx) : 0; if (dx) S.face = dx < 0 ? -1 : 1;
}
// For tests and the Proving Ground: the deed's state, read only. { picked, count, n, done, felt, opened }.
export function deedState(save, id) {
  const p = deedPicks(save)?.[id]; if (!p) return null;
  return { picked: p, count: Number(deedRecord(save)?.counts?.[id]) || 0, n: p.n, done: deedDone(save, id), felt: has(save.deeds.felt, id), opened: deedOpened(save, id) };
}
