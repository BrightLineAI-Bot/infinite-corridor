// Deed leads (Tim, 2026-12-12): a quest a hidden deed opens has its places found near where the deed opened it (the record's
// `from`; a far step keeps its own far centre), shows on the compass and the Atlas like any followed quest, and never sends the
// Wayfarer back to its giver (a delivery or the meal at their table is carried by the Relic Hunter); quests a giver opens are
// unchanged, saved places never move, and an old save (a deed-opened quest from before) is carried on its next settle.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { startJourney } from "../src/progression.ts";
import { APERTURE_BANDS } from "../src/items.ts";
import { QUESTS, questOpen, questState, questStep, stepPlace } from "../src/quests.ts";
import { QUEST_PLACES, questPlace, questTarget, questLeads, questTalk, questSpeak, questEvent, questCarry, farCentre } from "../src/quest-places.ts";
import { compassFollowTarget } from "../src/atlas-view.ts";
import { HIDDEN_DEEDS, DEED_WORDS, DEED_CARRY, deedPicks } from "../src/hidden-deeds.ts";
import { deedEvent } from "../src/hidden-deeds-run.ts";
import { myProgress, localAnswer } from "../src/hunter-rules.ts";

const band = (t) => APERTURE_BANDS[t].threshold;
function journey(seed, tier, spider = true) {
  const s: any = startJourney(Object.assign(freshSave(), { seed }), {}); s.perception.aperture = band(tier);
  if (spider) Object.assign(s.relicHunt.spider, { owned: true, out: true, perched: true });
  return s;
}
function pin(s, id, on, family, n) { deedPicks(s); s.deeds.picks[id] = { on, family, n }; return s; }
function game(s, rx = 0, ry = 0) { const g: any = new Game(s, 0); g.questNotices = []; g.message = ""; g.rx = rx; g.ry = ry; return g; }
const cheb = (p, c) => Math.max(Math.abs(p.rx - c.rx), Math.abs(p.ry - c.ry));
const earned = (s, id) => !!s.feats?.earned?.[QUESTS[id].ability];
const FAR = { rx: 26, ry: -20 }; // a deed done far from the Ember Refuge (inside 35 sections: the Far Sleep beyond holds no Starfields)

// Essence Walk opened by its deed at FAR (its deed's own gate), the deed counted in `fam`.
function essenceByDeed(seed, at = FAR, spider = true) {
  const s = pin(journey(seed, HIDDEN_DEEDS.quests["essence-walk"].gate.tier, spider), "essence-walk", "lowKill", "strange", 1), g = game(s, at.rx, at.ry);
  deedEvent(g, "lowKill", "strange"); return { s, g };
}

test("a deed done far from the Refuge: the first step's place is found near the deed's section; the giver's road still measures from the Refuge", () => {
  const { s, g } = essenceByDeed("LEADS-1");
  const q = questState(s, "essence-walk"); assert.equal(q.by, "deed"); assert.deepEqual(q.from, FAR, "the record keeps where the deed opened it");
  const p = stepPlace(s, "essence-walk", "starfield"); assert.ok(p && !p.relaxed, "a Starfield found near the deed");
  assert.ok(cheb(p, FAR) <= QUEST_PLACES.radius, `within the search of the deed's section (${p.rx}, ${p.ry})`);
  // the same quest on the giver's road (the giver's gate, same seed): measured from the Ember Refuge, as before
  const gv = journey("LEADS-1", QUESTS["essence-walk"].gate.tier); game(gv); assert.ok(questOpen(gv, "essence-walk"));
  const gq = questState(gv, "essence-walk"); assert.ok(!gq.by && !gq.from, "no deed, no from");
  const gp = stepPlace(gv, "essence-walk", "starfield"); assert.ok(gp.relaxed || cheb(gp, QUESTS["essence-walk"].from) <= QUEST_PLACES.radius, "the Refuge's search");
  assert.ok(!gp.relaxed && cheb(gp, QUESTS["essence-walk"].from) < cheb(gp, FAR) && cheb(p, FAR) < cheb(gp, FAR), "the deed's place is nearer the deed than the giver road's");
  assert.notDeepEqual([p.rx, p.ry], [gp.rx, gp.ry]);
  // in the Far Sleep (no Starfield there, by the same rules) the step relaxes to "any one will do", as a giver's would
  const { s: z } = essenceByDeed("LEADS-1", { rx: 90, ry: -70 }); assert.ok(stepPlace(z, "essence-walk", "starfield").relaxed); assert.equal(questTarget(z, "essence-walk"), null);
  // a far step keeps its own far centre (Tempo's Sky Stair, 50 sections out on the quest's bearing)
  const t = pin(journey("LEADS-1", HIDDEN_DEEDS.quests.tempo.gate.tier), "tempo", "kill", "fire", 1), gt = game(t, FAR.rx, FAR.ry); deedEvent(gt, "kill", "fire");
  assert.deepEqual(questState(t, "tempo").from, FAR);
  const tp = stepPlace(t, "tempo", "wind"), tg = journey("LEADS-1", QUESTS.tempo.gate.tier); game(tg);
  assert.deepEqual(tp, stepPlace(tg, "tempo", "wind"), "the far step's place is the giver road's own");
  if (!tp.relaxed) assert.ok(cheb(tp, farCentre("LEADS-1", "tempo", 50)) <= QUEST_PLACES.radii.skyway);
});

test("a deed done in a crossing measures from the section its door opens from", () => {
  const s = pin(journey("LEADS-DOOR", HIDDEN_DEEDS.quests["essence-walk"].gate.tier), "essence-walk", "lowKill", "strange", 1), g = game(s, 3, 3);
  g.area = "dungeon"; s.session.dungeonReturn = { rx: -60, ry: 55, x: 10, y: 10 }; deedEvent(g, "lowKill", "strange");
  assert.deepEqual(questState(s, "essence-walk").from, { rx: -60, ry: 55 });
});

test("the lead shows on the compass, the Atlas's Leads and the spider's answers, measured from where the Wayfarer stands", () => {
  const { s, g } = essenceByDeed("LEADS-2"), p = stepPlace(s, "essence-walk", "starfield"); assert.ok(!p.relaxed);
  const t = questTarget(s, "essence-walk"); assert.deepEqual([t.rx, t.ry], [p.rx, p.ry], "the compass points at the place, not the Refuge");
  const follow = { kind: "quest", id: "progress:essence-walk" };
  assert.equal(g.relicOffer?.follow?.id, follow.id, "the compass offered"); g.huntRelic(); assert.deepEqual(s.guidance.follow.id, follow.id);
  const c = compassFollowTarget(s, s.guidance.follow, { area: "overworld" }); assert.deepEqual([c.rx, c.ry], [p.rx, p.ry], "the needle follows it");
  const row = questLeads(s).find((r) => r.id === "essence-walk"); assert.deepEqual(row.at, { rx: p.rx, ry: p.ry }, "the Atlas's Leads row");
  assert.ok(row.detail.includes(DEED_CARRY["essence-walk"].steps.starfield) && !/meal lasts|Refuge/.test(row.detail), row.detail);
  s.session.area = "overworld"; s.session.rx = FAR.rx; s.session.ry = FAR.ry;
  const before = JSON.stringify(s), mp = myProgress(s).openQuests.find((q) => q.title === QUESTS["essence-walk"].title);
  assert.equal(JSON.stringify(s), before, "read only");
  const d = cheb(p, FAR); assert.ok(mp.where.startsWith(`section ${p.rx}, ${p.ry}, `) && (d ? mp.where.includes(`about ${d} section`) && mp.where.endsWith("of you") : true), mp.where);
  const way = `${p.ry < FAR.ry ? "north" : p.ry > FAR.ry ? "south" : ""}${p.ry !== FAR.ry && p.rx !== FAR.rx ? "-" : ""}${p.rx < FAR.rx ? "west" : p.rx > FAR.rx ? "east" : ""}`;
  if (d) assert.ok(mp.where.includes(` ${way} of you`), mp.where);
  assert.ok(localAnswer(s, "my quests").text.includes(mp.where), "the local answer names it too");
  // in a crossing, measured from the section its door opens from
  s.session.area = "dungeon"; s.session.dungeonReturn = { rx: p.rx, ry: p.ry }; assert.ok(myProgress(s).openQuests.find((q) => q.title === QUESTS["essence-walk"].title).where.endsWith("the section you stand in"));
  // a giver's quest is answered as before (no `where`)
  const gv = journey("LEADS-2", QUESTS["essence-walk"].gate.tier); game(gv); assert.ok(!("where" in myProgress(gv).openQuests.find((q) => q.title === QUESTS["essence-walk"].title)));
});

test("Essence Walk opened by a deed: the meal is carried at once, the Starfield finishes it in the field, and the ability is granted", () => {
  const { s, g } = essenceByDeed("LEADS-3");
  const q = questState(s, "essence-walk"); assert.ok(Number.isFinite(q.carried?.meal), "the meal carried"); assert.equal(questStep(s, "essence-walk").key, "starfield", "the Starfield waits; no meal at the Refuge");
  const n = g.questNotices.find((x) => x.title === DEED_WORDS.carried); assert.ok(n && n.kind === "deed" && n.say === DEED_CARRY["essence-walk"].spider, "a banner and the spider's line");
  assert.ok(g.questNotices.some((x) => x.title === DEED_WORDS.banner), "the deed's own banner as well");
  assert.ok(s.narrative.journal.some((j) => j.recordId === "quest:essence-walk:open" && !j.text.includes("Hollis Dray's table in the Refuge")), "the Journal's steps for the field");
  // resumed part way, the meal still holds (no meal in effect: it was never eaten)
  const b = deserializeSave(serializeSave(s)); assert.equal(questStep(b, "essence-walk").key, "starfield"); assert.ok(!s.meal);
  g.questNotices = []; g.questPlaceCleared("starfield");
  assert.equal(questState(s, "essence-walk").state, "done"); assert.ok(earned(s, "essence-walk"), "the ability is granted");
  assert.ok(g.questNotices.some((x) => x.title === "QUEST COMPLETE"));
  // Hollis acknowledges it once, the next time he is met
  const said = questTalk(s, "refuge-farmer"); assert.ok(said?.includes(DEED_CARRY["essence-walk"].giver)); assert.equal(questTalk(s, "refuge-farmer"), null, "once");
});

test("Glyph Mine opened by a deed: the five sigils carried to Sela the moment they are collected; the ability is granted, Sela says so once", () => {
  const s = pin(journey("LEADS-4", HIDDEN_DEEDS.quests["glyph-mine"].gate.tier), "glyph-mine", "chest", "desert", 1), g = game(s, FAR.rx, FAR.ry);
  deedEvent(g, "chest", "desert"); assert.ok(questOpen(s, "glyph-mine")); assert.deepEqual(questState(s, "glyph-mine").from, FAR);
  assert.ok(!g.questNotices.some((x) => x.title === DEED_WORDS.carried), "nothing to carry yet");
  for (let i = 0; i < 5; i++) {
    const r = questEvent(s, { on: "kill", kind: "veinWraith", where: ["husk"], areaId: "seedrealm:husk:x", x: 5 + i, y: 5 });
    assert.equal(r.lay.length, 1); g.map.objects.push(r.lay[0]); g.questTokenAct(r.lay[0]);
  }
  assert.equal(questState(s, "glyph-mine").state, "done", "no trip to the Refuge"); assert.ok(Number.isFinite(questState(s, "glyph-mine").carried.sela));
  assert.ok(earned(s, "glyph-mine"), "the ability is granted");
  const n = g.questNotices.find((x) => x.title === DEED_WORDS.carried); assert.ok(n && n.say === DEED_CARRY["glyph-mine"].spider);
  const order = g.questNotices.map((x) => x.title); assert.ok(order.indexOf(DEED_WORDS.carried) < order.indexOf("QUEST COMPLETE"), "carried, then complete");
  const r = questSpeak(s, "keeper-sela"); assert.ok(r.line.includes(DEED_CARRY["glyph-mine"].giver) && !r.done.length); assert.ok(!questSpeak(s, "keeper-sela").line?.includes(DEED_CARRY["glyph-mine"].giver), "said once");
  // before the spider wakes, the land carries it
  const a = pin(journey("LEADS-4B", HIDDEN_DEEDS.quests["glyph-mine"].gate.tier, false), "glyph-mine", "chest", "desert", 1), ga = game(a, 4, 4); deedEvent(ga, "chest", "desert");
  questState(a, "glyph-mine").steps.wraiths = 10; ga.questDone([]); assert.equal(questState(a, "glyph-mine").state, "done"); const na = ga.questNotices.find((x) => x.title === DEED_WORDS.carried); assert.ok(na && !na.say && na.detail.includes("the land")); assert.ok(a.narrative.journal.some((j) => j.recordId === "quest:glyph-mine:carried" && j.text === DEED_CARRY["glyph-mine"].alone));
});

test("quests a giver opened are unchanged: the delivery still waits for the giver; questCarry never touches them", () => {
  const s = journey("LEADS-5", QUESTS["glyph-mine"].gate.tier), g = game(s, FAR.rx, FAR.ry); assert.ok(questOpen(s, "glyph-mine"));
  const q = questState(s, "glyph-mine"); assert.ok(!q.by && !q.from);
  q.steps.wraiths = 10; g.questDone([]); g.settleQuests();
  assert.ok(questOpen(s, "glyph-mine")); assert.equal(questStep(s, "glyph-mine").key, "sela", "still Sela's"); assert.ok(!q.carried);
  assert.deepEqual(questCarry(s, "glyph-mine"), []);
  assert.deepEqual(questTarget(s, "glyph-mine"), { area: "overworld", rx: 0, ry: 0, kind: "guidance", name: "Sela" }, "the compass still points at Sela");
  const r = questSpeak(s, "keeper-sela"); assert.deepEqual(r.done, ["glyph-mine"]); assert.equal(r.line, QUESTS["glyph-mine"].deliver);
  // Essence Walk on the giver's road still asks for the meal at Hollis's table
  const e = journey("LEADS-5", QUESTS["essence-walk"].gate.tier); game(e); assert.equal(questStep(e, "essence-walk").key, "meal");
  assert.equal(questTarget(e, "essence-walk").name, "Hollis Dray's table");
});

test("saved places never move: a deed-opened quest's place stays where it was resolved, wherever the Wayfarer goes; a giver's quest is not moved by its deed", () => {
  const { s, g } = essenceByDeed("LEADS-6"), p = { ...stepPlace(s, "essence-walk", "starfield") }, places = JSON.stringify(questState(s, "essence-walk").places);
  g.rx = -40; g.ry = 30; g.settleQuests(); questPlace(s, "essence-walk", "starfield"); questTarget(s, "essence-walk");
  const b = game(deserializeSave(serializeSave(s)), -40, 30); b.settleQuests();
  for (const x of [s, b.save]) { assert.deepEqual(stepPlace(x, "essence-walk", "starfield"), p); assert.equal(JSON.stringify(questState(x, "essence-walk").places), places); }
  // a giver opened it first; its deed done far away later moves nothing
  const v = pin(journey("LEADS-6", QUESTS["essence-walk"].gate.tier), "essence-walk", "lowKill", "strange", 1), gv = game(v, FAR.rx, FAR.ry), was = JSON.stringify(questState(v, "essence-walk"));
  deedEvent(gv, "lowKill", "strange"); assert.equal(JSON.stringify(questState(v, "essence-walk")), was);
});

test("an old save: a deed-opened quest from before deed leads keeps its places and is carried on its next settle; giver quests and other fields untouched", () => {
  const s = journey("LEADS-7", 8); game(s);
  s.quests.open["glyph-mine"] = { state: "open", at: 5, by: "deed", steps: { wraiths: 40 }, counts: { wraiths: 5 }, places: [], future: { keep: 1 } };
  s.quests.open["essence-walk"] = { state: "open", at: 6, by: "deed", steps: {}, places: [{ step: "starfield", rx: 3, ry: -4, dungeon: "d" }] };
  const raw = JSON.parse(JSON.stringify(s)), m = migrateSave(raw);
  assert.equal(m.version, 14, "schema unchanged"); assert.ok(!("from" in m.quests.open["glyph-mine"]) && !("carried" in m.quests.open["glyph-mine"]), "nothing added by the migration");
  assert.deepEqual(m.quests.open["glyph-mine"].future, { keep: 1 }, "unknown fields kept");
  const bad = migrateSave(JSON.parse(JSON.stringify({ ...raw, quests: { ...raw.quests, open: { ...raw.quests.open, tempo: { state: "open", at: 1, steps: {}, places: [], from: { rx: "x" }, carried: { a: -1, b: 3.7 }, thanked: "no" } } } })));
  assert.ok(!("from" in bad.quests.open.tempo) && !("thanked" in bad.quests.open.tempo)); assert.deepEqual(bad.quests.open.tempo.carried, { b: 3 });
  const g = game(m, 20, 20); g.settleQuests();
  assert.equal(questState(m, "glyph-mine").state, "done", "carried on the next settle"); assert.ok(earned(m, "glyph-mine"));
  assert.deepEqual(stepPlace(m, "essence-walk", "starfield"), { step: "starfield", rx: 3, ry: -4, dungeon: "d" }, "its place never moves");
  assert.equal(questStep(m, "essence-walk").key, "starfield", "its meal carried");
  const kept = migrateSave(JSON.parse(JSON.stringify(m))); assert.deepEqual(kept.quests.open["essence-walk"].carried, questState(m, "essence-walk").carried, "kept through a save");
  assert.ok(questOpen(m, "tempo") && !questState(m, "tempo").by, "a giver's quest is untouched");
});
