// The quest run (questing split, part 1; Tim, 2026-12-05: "when we do the narrative turn, break out all the questing into its own
// module off game.js?v=r1441-7a8e23b33a63"). Moved verbatim from game.ts, behaviour-identical: each function takes the Game first and reaches every Game
// method and field through `game.`; game.ts keeps a one-line method of the same name and parameters for each. No state is kept
// here: the runtime stays on the Game (questNotices, message, leadNotice, _hatchTold) and the save (quests, mounts.hatchling,
// the compass choice). The data and rules are quests.ts and quest-places.ts (the progression quests), leads.ts (rumours) and
// hatchling.ts (the rescue). What a new quest hooks into: questDone (completion and reward), questKill / questTokenAct /
// questSpeakTo / questPlaceCleared (its steps' deeds), questArea (an area's arrival: tokens laid again, empty places giving way)
// and settleQuests (opening, gifts, the giver's place the compass reads).
import { RUMOUR_SPEAKERS, rumourTurn } from "./leads.js?v=r1441-7a8e23b33a63";
import { ensureMounts, ridingMount } from "./beast-mounts.js?v=r1441-7a8e23b33a63";
import { HATCHLING, chooseRescueSite, guardId, guardKind } from "./hatchling.js?v=r1441-7a8e23b33a63";
import { homeKey } from "./hometowns.js?v=r1441-7a8e23b33a63";
import { journalOnce } from "./interactions.js?v=r1441-7a8e23b33a63";
import { setCompassChoice } from "./types.js?v=r1441-7a8e23b33a63";
import { mapWidth } from "./tool-kit.js?v=r1441-7a8e23b33a63";
import { hashSeed } from "./random.js?v=r1441-7a8e23b33a63";
import { APERTURE_BANDS, apertureBand, activeSkill } from "./items.js?v=r1441-7a8e23b33a63"; // activeSkill: Double Major's either slot
import { QUESTS, QUEST_RUN_IDS, questDue, questOpen, questState } from "./quests.js?v=r1441-7a8e23b33a63";
import { ROW_BY_ID, stateV0 } from "./progression.js?v=r1441-7a8e23b33a63";
import { QUEST_WORDS, openQuest, questArrive, questClear, questEvent, questGift, questLay, questSpeak, questToken } from "./quest-places.js?v=r1441-7a8e23b33a63";
import { grantWorld } from "./world-finds.js?v=r1441-7a8e23b33a63";
import { RELIC_HUNTER, wakeRelicHunter } from "./relic-hunter.js?v=r1441-7a8e23b33a63"; // Region Leads: Sela's errand wakes the spider
import { isCanyonId } from "./canyon.js?v=r1441-7a8e23b33a63";
import { farCivAt } from "./far-realms.js?v=r1441-7a8e23b33a63";
import { isSkyland } from "./skylands.js?v=r1441-7a8e23b33a63";
import { settleDeeds, deedCarry } from "./hidden-deeds-run.js?v=r1441-7a8e23b33a63"; // Hidden Deeds: a done deed opens its quest first (its own, lower gate); deed leads: the spider carries a giver's step

// ---------------------------------------------------------------- leads (leads.ts)
// Progression Phase 4 (docs/progression-design.md 2.5 G2, 2.6): while fewer than LEADS.floor leads stand, one of the people who
// already speak (leads.ts RUMOUR_SPEAKERS, the hamlets' folk and the Listener towns' cooks) tells a rumour in place of an idle line. Overworld only.
export function rumourInstead(game, o) {
  if (game.area !== "overworld" || !o || !(RUMOUR_SPEAKERS.includes(o.id) || (o.cook && !o.refugeFarmer) || (o.kind === "npc" && o.settlement && o.settlement !== "ember-refuge"))) return null;
  const t = rumourTurn(game.save, o.id || o.name || "", game.rx, game.ry); if (!t) return null;
  if (t.first) game.leadNotice = true; // main.ts: the first lead's banner, once (hints.ts)
  return t.text;
}
// ---------------------------------------------------------------- the Triceratops hatchling's rescue quest (hatchling.ts)
// The rescue: his mother at the Beast Hotel gives the quest; the site (version-pinned from the seed and the hometown, on previewed
// ground that joins the section's edges) is kept on the quest. Previews never touch the save.
export function hatchMamaTalk(game, o) {
  const h = ensureMounts(game.save).hatchling, q = h.quest, Q = HATCHLING.quest, M = Q.messages;
  if (h.owned) return { ok: true, message: (game.message = M.thanks) };
  if (!game.hatchMamaOpen()) return { ok: false, message: (game.message = "The straw is empty.") }; // progression Phase 3: not before Infinite II in Exploration
  if (q.state === "active") return { ok: true, message: (game.message = `${M.already} (${q.rx},${q.ry} on your Atlas.)`) };
  const from = homeKey(game.save), site = chooseRescueSite(game.save.seed, from, (rx, ry) => !!game.crossingHuntGround(rx, ry));
  Object.assign(q, { state: "active", v: Q.version, scaled: Q.scaled, from, rx: site.rx, ry: site.ry, guards: Array.from({ length: Q.guards }, (_, i) => guardId(i)), cleared: [] });
  journalOnce(game.save, "hatchling:quest", `${M.offer} (${site.rx},${site.ry})`, "Beast Hotel");
  setCompassChoice(game.save, { follow: { kind: "rescue" } }); // 2026-11-19 (Tim): taking the quest points the compass at it
  (game.questNotices ||= []).push({ title: Q.names.quest.toUpperCase(), detail: `${site.rx},${site.ry} · marked on the Atlas`, kind: "discovery" });
  if (o) o.state = "sick";
  return { ok: true, message: (game.message = M.offer), quest: q };
}
// On every overworld load of the site: the pen (its spot chosen once, on open level ground the rules can walk to, and kept) and the
// guards not yet driven off. Objects and actors laid over the place as loaded: never a tile, never a generator change.
export function placeHatchRescue(game) {
  const h = game.save.mounts?.hatchling, q = h?.quest; if (game.area !== "overworld" || !q || q.state !== "active" || h.owned || q.rx !== game.rx || q.ry !== game.ry) return null;
  const M = game.map, W = mapWidth(M, game.area), Q = HATCHLING.quest, seed = game.save.seed;
  const stands = (x, y) => Number.isFinite(x) && Number.isFinite(y) && game.openFoot(M, W, x, y) && !game.hazardFoot(M, W, x, y);
  if (!stands(q.x, q.y)) {
    const P = game.huntSpots(M), list = P?.ground || [];
    let t = list.length ? list[hashSeed(`${seed}:hatchling-pen:v${Q.version}`) % list.length] : null;
    if (!t) t = M.tiles.filter((u) => stands(u.x, u.y) && !(Number(u.elev) > 0)).sort((a, b) => Math.hypot(a.x - 16, a.y - 16) - Math.hypot(b.x - 16, b.y - 16) || a.y - b.y || a.x - b.x)[0];
    if (!t) return null; q.x = t.x; q.y = t.y;
  }
  if (M.objects.some((o) => o.kind === "hatchPen")) return null;
  const pen = { id: "hatch-pen", kind: "hatchPen", name: Q.names.pen, x: q.x, y: q.y, state: "guarded", actions: ["free"] }; M.objects.push(pen);
  for (let i = 0; i < Q.guards; i++) {
    const id = guardId(i); if (q.cleared.includes(id) || game.enemies.some((e) => e.id === id)) continue;
    let at = null; for (let k = 0; k < 8 && !at; k++) { const a = (i / Q.guards + k / 8) * Math.PI * 2, x = Math.round(q.x + Math.cos(a) * Q.ring), y = Math.round(q.y + Math.sin(a) * Q.ring); if (stands(x, y)) at = { x, y }; }
    const e = game.createEnemyFromSpawn({ id, kind: guardKind(seed, i, q.v || Q.version), ...(at || { x: q.x, y: q.y }) }, "overworld"); game.enemies.push(e);
    if (Number(q.scaled) >= 1) { game.scaleToRegion(e); e.hatchScaled = true; } // HATCHLING.quest.scaled: the guards take their region here, on every visit (the fresh-section pass skips them)
  }
  pen.state = game.hatchGuardsLeft() ? "guarded" : "open";
  const k = `hatch:${game.rx},${game.ry}`; if (game._hatchTold !== k) { game._hatchTold = k; (game.questNotices ||= []).push({ title: Q.names.quest.toUpperCase(), detail: Q.messages.arrive, kind: "discovery" }); }
  return pen;
}
export function hatchGuardsLeft(game) { let n = 0; for (const e of game.enemies) if (!e.dead && e.hp > 0 && String(e.id).startsWith("hatchling-guard:")) n++; return n; }
export function hatchGuardDown(game, e) {
  const q = game.save.mounts?.hatchling?.quest; if (!q || q.state !== "active" || q.cleared.includes(e.id)) return;
  q.cleared.push(e.id); const pen = game.map.objects?.find((o) => o.kind === "hatchPen"); if (pen) pen.state = game.hatchGuardsLeft() ? "guarded" : "open";
}
export function freeHatchling(game, o) {
  const h = ensureMounts(game.save).hatchling, q = h.quest, Q = HATCHLING.quest;
  if (h.owned || q.state !== "active") { game.map.objects = game.map.objects.filter((u) => u !== o); return { ok: false, message: (game.message = "The pen is empty.") }; }
  if (game.hatchGuardsLeft()) return { ok: false, message: (game.message = Q.messages.guarded) };
  game.map.objects = game.map.objects.filter((u) => u !== o);
  h.owned = true; q.state = "rescued"; h.form = "baby"; if (ridingMount(game.save)) game.dismount();
  game.sendHatchlingOut({ x: o.x, y: o.y });
  journalOnce(game.save, "hatchling:rescued", `${Q.messages.freed} (${q.rx},${q.ry})`, "Beast Hotel");
  (game.questNotices ||= []).push({ title: "TRICERATOPS HATCHLING", detail: "your companion · hold Act to call or rest him · Pack → Supplies", kind: "discovery" });
  game.sync(); return { ok: true, message: (game.message = Q.messages.freed) };
}
// ---------------------------------------------------------------- progression Phase 7 (quests.ts, quest-places.ts)
// A quest whose gate is met opens once (Exploration: while its ability is withheld; Classic: while today's rules do not give it):
// a banner, a Journal line, its places resolved and saved; the Journal's Leads list it and following it points the compass.
export function settleQuests(game) {
  const tier = APERTURE_BANDS.indexOf(apertureBand(game.save.perception?.aperture || 0)), out = [];
  settleDeeds(game, tier); // Hidden Deeds (hidden-deeds-run.ts): a felt deed whose gate is met opens its quest before any giver's
  game.questDone([]); // deed leads: a deed-opened quest waiting at its giver (one opened before deed leads) is carried now
  for (const id of QUEST_RUN_IDS) {
    const Q = QUESTS[id], giverAt = game.questGiverAt(Q);
    if (questOpen(game.save, id) && giverAt) { questState(game.save, id).giverAt = giverAt; continue; } // Phase 8: the quarry keeper moves with home
    if (Q.wakes === "relic-hunter" && questOpen(game.save, id) && game.save.relicHunt?.spider?.owned) { questState(game.save, id).state = "done"; continue; } // woken another way first: the errand closes quietly
    if (!questDue(game.save, id, tier, Q.ability ? ["owned", "open"].includes(stateV0(game.save, ROW_BY_ID[Q.ability])) : false)) continue;
    openQuest(game.save, id, { giverAt }); out.push(id);
    (game.questNotices ||= []).push({ title: QUEST_WORDS.open, detail: `${Q.title} · ${Q.giver ? `${Q.giverName} asks for you` : "far out, something calls"} · Journal → Quests`, kind: "quest" });
    journalOnce(game.save, `quest:${id}:open`, `${Q.title}. ${Q.giver ? `${Q.giverName} ${Q.giver === "quarry-keeper" ? "at the Refuge quarry" : "at the Refuge"} has work for you.` : Q.opened || ""} ${Q.steps.map((q) => q.text).join(" ")}`, "Quests");
  }
  for (const id of QUEST_RUN_IDS) { const g = questGift(game.save, id); if (!g) continue; // a quest's gift, handed once as it opens (or, opened before gifts, now)
    (game.questNotices ||= []).push({ title: QUEST_WORDS.gift, detail: `${QUESTS[id].title} · ${QUESTS[id].giverName} gives you ${g.label}`, kind: "quest" }); journalOnce(game.save, `quest:${id}:gift`, g.line, "Quests"); }
  return out;
}
// Where a quest's giver stands, when it is not the Refuge itself: Shale at the quarry (refuge-lands.ts), which belongs to home.
export function questGiverAt(game, Q) { if (Q?.giver !== "quarry-keeper") return null; const q = game.refugeLandsWhere()?.quarry; return q && Number.isInteger(q.rx) ? { rx: q.rx, ry: q.ry } : null; }
// A place cleared that a quest's step may ask for (`place`: a quest-places.ts kind). Completed quests grant their ability.
export function questPlaceCleared(game, place, at = {}) { game.questDone(questClear(game.save, place, at)); }
// Completed quests grant their ability (world-finds.ts grantWorld: Exploration earned; Classic early, or the consolation).
export function questDone(game, ids) {
  ids = [...(ids || [])]; for (const id of deedCarry(game)) if (!ids.includes(id)) ids.push(id); // deed leads: a giver's step the spider carried
  for (const id of ids) { const Q = QUESTS[id], n = Q.ability ? grantWorld(game.save, Q.ability, "b", id) : null;
    if (Q.wakes === "relic-hunter" && wakeRelicHunter(game.save)) { (game.questNotices ||= []).push({ title: RELIC_HUNTER.name.toUpperCase(), detail: RELIC_HUNTER.text.joinedBanner, kind: "discovery" }); game.message ||= RELIC_HUNTER.text.holdHint; } // Region Leads: Sela's errand
    (game.questNotices ||= []).push({ title: QUEST_WORDS.done, detail: Q.title, kind: "quest" }); journalOnce(game.save, `quest:${id}:done`, Q.done, "Quests"); if (n) game.worldNotices([n]); }
}
// ---------------------------------------------------------------- progression Phase 8 (quests.ts, quest-places.ts)
// The section the Wayfarer's deed counts for (in a crossing, the section it opens from), and the tags of the area (quests.ts
// step `where`): the Hollow Husk, a canyon crater, a Pentagon, the Storm Halls.
export function questSection(game) { const r = game.area === "dungeon" ? game.save.session?.dungeonReturn : null; return { rx: Number.isInteger(r?.rx) ? r.rx : game.rx, ry: Number.isInteger(r?.ry) ? r.ry : game.ry }; }
export function questWhere(game) {
  const out = [], M = game.map || {};
  if (game.area === "dungeon" && M.seedRealm?.realm === "husk") out.push("husk");
  if (game.area === "dungeon" && isCanyonId(game.areaId())) out.push("canyon");
  if (game.area === "dungeon" && M.building?.pentagon) out.push("pentagon");
  if (game.area === "overworld" && farCivAt(game.save.seed, game.rx + .5, game.ry + .5)?.id === "storm") out.push("storm");
  return out;
}
// A foe felled: a quest's step may count it, or lay what it leaves (a heart, a sigil) where it fell.
export function questKill(game, e) {
  if (!e || e.summonedBy || e.illusion || e.astralCompanionOf || !QUEST_RUN_IDS.some((id) => questOpen(game.save, id))) return;
  const at = game.questSection(), r = questEvent(game.save, { on: "kill", kind: e.kind, where: game.questWhere(), far: Math.hypot(at.rx, at.ry), aegis: !!e.aegisTurned, force: game.save.magicSkills?.active?.id === "force-channel" || !!activeSkill(game.save, "force-channel"),
    areaId: String(game.areaId()), x: e.x, y: e.y, rx: at.rx, ry: at.ry, at: Math.floor(Number(game.save.playSeconds) || 0) });
  for (const o of r.lay) { (game.map.objects ||= []).push(o); game.message = `${o.name} lies where it fell. Act to collect it.`; }
  game.questDone(r.done);
}
// Act on a quest token: collect it (a heart, a sigil) or wind it (the metronome).
export function questTokenAct(game, o) {
  const r = questToken(game.save, o.token, o.at || null); game.map.objects = (game.map.objects || []).filter((q) => q !== o);
  if (!r) return { ok: false, message: (game.message = `${o.name} crumbles: it was for a quest no longer waiting.`) };
  game.message = r.step.need ? `${o.name}: ${r.n} of ${r.need}.${r.n >= r.need && !r.done.length ? ` ${r.step.needs ? "" : "Now take them back."}` : ""}`.trim() : `You wind the ${o.name.toLowerCase()}. It ticks, and everything on the islands starts to move on its beat.`;
  if (r.step.take && QUESTS[r.id].took) game.message = QUESTS[r.id].took; // an errand's thing taken (the Relic Hunter's legs)
  if (r.step.need && r.n >= r.need && QUESTS[r.id].steps.some((q) => q.on === "speak")) game.message = `${o.name}: ${r.n} of ${r.need}. Take them to ${QUESTS[r.id].giverName}.`;
  game.questDone(r.done); game.sync(); return { ok: true, message: game.message };
}
// A word with a quest's giver: a delivery, else their own words about it. Returns the line, or null.
// `keepFirst`: a first-journey line was just said (leads.ts); it stands unless a delivery was made (Sela's errand offer waits for the next word)
export function questSpeakTo(game, o, keepFirst = false) { if (!o?.id) return null; const r = questSpeak(game.save, o.id); game.questDone(r.done); return keepFirst && !r.done.length ? null : r.line; }
// Open floor near the Wayfarer, for something a quest lays (the metronome).
export function questSpot(game, from = null) {
  const p = from || game.player || {}, w = mapWidth(game.map, game.area), T = game.map?.tiles || [], x0 = Math.round(Number(p.x) || 0), y0 = Math.round(Number(p.y) || 0);
  for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = x0 + dx, y = y0 + dy, t = T[y * w + x];
    if (t && !t.blocked && x > 0 && y > 0 && !(game.map.objects || []).some((o) => Math.round(o.x) === x && Math.round(o.y) === y)) return { x, y }; }
  return { x: x0, y: y0 };
}
// As an area loads: the tokens a quest left in it laid again (and the metronome on its Skyland); a place pointed at that turns
// out empty gives way to the next (quest-places.ts questArrive).
export function questArea(game, area) {
  if (!QUEST_RUN_IDS.some((id) => questOpen(game.save, id))) return;
  const id = String(game.areaId()), ret = game.save.session?.dungeonReturn, sky = area === "dungeon" && isSkyland(id) && Number.isInteger(ret?.rx) ? { rx: ret.rx, ry: ret.ry } : null, spot = game.questSpot();
  const entry = area === "dungeon" && Number.isFinite(Number(game.map?.entry?.x)) ? questSpot(game, game.map.entry) : spot; // the Wayfarer arrives there (an errand's thing waits beside it)
  for (const o of questLay(game.save, { areaId: id, skyland: sky, x: spot.x, y: spot.y, entry })) if (!(game.map.objects ||= []).some((q) => q.id === o.id)) game.map.objects.push(o);
  questArrive(game.save, { area, rx: game.rx, ry: game.ry, areaId: id, objects: game.map.objects || [], enemies: [...(game.enemies || []), ...(game.map.enemySpawns || [])], horde: area === "dungeon" && !!game.save.consequences?.dungeons?.[id]?.horde });
}
