// Hidden Deeds, phase 1 (hidden-deeds.ts, hidden-deeds-run.ts; Tim, 2026-12-12): picks fixed per world and spread over the
// families, counting by family on events only, a deed opening its quest when its gate is met, "felt" then opening as the gate is
// met, no double opening with the giver, held abilities skipped, the murmurs at most once each, save normalisation and migration,
// exact resume, the spider never revealing a deed not yet done, and the spider's Part B answers (quests to come, threads, deeds).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { startJourney } from "../src/progression.ts";
import { APERTURE_BANDS } from "../src/items.ts";
import { QUESTS, QUEST_IDS, questOpen, questState } from "../src/quests.ts";
import { questTalk } from "../src/quest-places.ts";
import { FAMILY_IDS, familyOf } from "../src/region-leads.ts";
import { HIDDEN_DEEDS, DEED_IDS, DEED_ONS, DEED_WORDS, DEED_VOICE, deedPick, deedPicks, deedTally, deedDue, deedsKnown, deedWords, ensureHiddenDeeds } from "../src/hidden-deeds.ts";
import { deedEvent, deedKill, deedArea, settleDeeds, deedLive } from "../src/hidden-deeds-run.ts";
import { myProgress, localAnswer, runHunterTool } from "../src/hunter-rules.ts";
import { THREADS, THREAD_ORDER } from "../src/threads.ts";

const band = (t) => APERTURE_BANDS[t].threshold;
// An Exploration journey (every route-b ability withheld until earned) with the spider woken, at Aperture band `tier`.
function journey(seed = "DEEDS", tier = 0, spider = true) {
  const s: any = startJourney(Object.assign(freshSave(), { seed }), {}); s.perception.aperture = band(tier);
  if (spider) Object.assign(s.relicHunt.spider, { owned: true, out: true, perched: true });
  return s;
}
// Every deed set to one option, so a test chooses what counts (the table's own picks are tested on their own).
function pin(s, id, on, family, n) { deedPicks(s); s.deeds.picks[id] = { on, family, n }; return s; }
function game(s) { const g: any = new Game(s, 0); g.questNotices = []; g.message = ""; return g; }
const times = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };

test("the table: six quests, one per family where possible, options thematic and in range, gates below the givers'", () => {
  assert.ok(DEED_IDS.length >= 6 && DEED_IDS.length <= 8);
  for (const id of DEED_IDS) {
    const T = HIDDEN_DEEDS.quests[id], Q = QUESTS[id];
    assert.ok(Q && Q.ability && QUEST_IDS.includes(id), `${id} is a reward-bearing quest`);
    assert.ok(T.gate.tier < Q.gate.tier, `${id}: the deed's gate is below the giver's`);
    assert.ok(!Q.gate.far && !Q.gate.robot, `${id}: no far or robot gate the deed could not lower`);
    for (const o of T.options) { assert.ok(DEED_ONS.includes(o.on)); assert.ok(FAMILY_IDS.includes(o.family)); assert.ok(Number.isInteger(o.n) && o.n > 0 && o.n <= 60, "a few hours of ordinary play"); }
    assert.ok(T.options.some((o) => ["kill", "elite", "lowKill", "clear"].includes(o.on)), `${id}: a deed a player can grind (Tim: grinding should work)`);
  }
  for (const fam of FAMILY_IDS) { const V = DEED_VOICE[fam]; assert.equal(V.murmur.length, HIDDEN_DEEDS.hints.length); for (const k of ["found", "felt", "ready", "alone"]) assert.ok(V[k].length > 10); }
  for (const fam of FAMILY_IDS) for (const line of DEED_VOICE[fam].murmur) assert.ok(!/\d/.test(line), "a murmur never names a count");
});

test("picks: deterministic per seed, spread over distinct families, varied across seeds, saved on first read and never moved", () => {
  assert.deepEqual(deedPick("ALPHA"), deedPick("ALPHA"));
  const seen = Object.fromEntries(DEED_IDS.map((id) => [id, new Set()]));
  for (let i = 0; i < 60; i++) {
    const p = deedPick(`SEED-${i}`), fams = new Set(Object.values(p).map((q: any) => q.family));
    assert.equal(fams.size, DEED_IDS.length, "one family each");
    for (const id of DEED_IDS) { assert.ok(HIDDEN_DEEDS.quests[id].options.some((o) => o.on === p[id].on && o.family === p[id].family && o.n === p[id].n)); seen[id].add(`${p[id].on}/${p[id].family}`); }
  }
  for (const id of DEED_IDS) assert.ok(seen[id].size >= 2, `${id}: the deed varies by seed`);
  const s: any = freshSave(); delete s.seed; assert.equal(s.deeds.picks, null, "no seed yet: no picks"); assert.equal(deedPicks(s), null);
  s.seed = "ALPHA"; const first = deedPicks(s); assert.deepEqual(first, deedPick("ALPHA")); assert.deepEqual(s.deeds.picks, first, "saved");
  s.deeds.picks["tempo"] = { on: "chest", family: "fen", n: 2 }; assert.equal(deedPicks(s).tempo.family, "fen", "a saved pick is read, never re-rolled");
});

test("counting by family on events: only the picked event in the picked family moves; nothing allocated when nothing happens", () => {
  const s = pin(pin(journey("COUNT"), "tempo", "kill", "fire", 40), "glyph-mine", "chest", "desert", 8);
  const none = deedTally(s, "kill", "frost"); assert.equal(none.length, 0); assert.equal(deedTally(s, "chest", "fire"), none, "the shared empty list");
  assert.equal(deedTally(s, "kill", null), none);
  deedTally(s, "kill", "fire"); deedTally(s, "kill", "fire"); deedTally(s, "chest", "desert");
  assert.equal(s.deeds.counts.tempo, 2); assert.equal(s.deeds.counts["glyph-mine"], 1);
  const g = game(s); deedEvent(g, "kill", "water"); deedEvent(g, "chest", "fire"); assert.equal(s.deeds.counts.tempo, 2); assert.equal(s.deeds.counts["glyph-mine"], 1);
  const src = readFileSync(new URL("../src/game.ts", import.meta.url), "utf8");
  for (const hook of ["deedKill(this, e)", 'deedEvent(this, "clear")', 'deedEvent(this, "chest")', "deedArea(this, area)"]) assert.ok(src.includes(hook), `game.ts calls ${hook}`);
  const run = readFileSync(new URL("../src/hidden-deeds-run.ts", import.meta.url), "utf8"); assert.ok(run.includes("familyAt("), "the family is read with the memoised familyAt");
});

test("the Game's events: kills, elites and low-health wins counted in the section's family; a section first walked counts once, never on a reload", () => {
  let fx = null; for (let x = 20; x < 120 && !fx; x++) for (let y = -30; y <= 30 && !fx; y++) if (familyOf("KILLS", x, y) === "fire") fx = { x, y };
  assert.ok(fx, "a fire section");
  const s = pin(pin(pin(journey("KILLS"), "tempo", "kill", "fire", 40), "blade-stream", "elite", "fire", 3), "essence-walk", "lowKill", "fire", 5);
  const g = game(s); g.rx = fx.x; g.ry = fx.y;
  deedKill(g, { kind: "slime" }); assert.equal(s.deeds.counts.tempo, 1); assert.equal(s.deeds.counts["blade-stream"] || 0, 0); assert.equal(s.deeds.counts["essence-walk"] || 0, 0);
  deedKill(g, { kind: "x", eliteId: "e1" }); assert.equal(s.deeds.counts.tempo, 2); assert.equal(s.deeds.counts["blade-stream"], 1);
  g.player.hp = Math.max(1, Math.floor((s.maxHp || g.player.maxHp) * .2)); deedKill(g, { kind: "x" }); assert.equal(s.deeds.counts["essence-walk"], 1);
  // a section first walked
  let frost = null; for (let x = 20; x < 140 && !frost; x++) for (let y = -40; y <= 40 && !frost; y++) if (familyOf("WALK", x, y) === "frost") frost = { x, y };
  const w = pin(journey("WALK"), "power-aegis", "section", "frost", 12), gw = game(w);
  gw.rx = frost.x; gw.ry = frost.y; gw.loadArea("overworld"); assert.equal(w.deeds.counts["power-aegis"], 1, "new ground counts");
  gw.loadArea("overworld"); assert.equal(w.deeds.counts["power-aegis"], 1, "the same section again: no");
  const back = game(deserializeSave(serializeSave(w))); assert.equal(back.save.deeds.counts["power-aegis"], 1, "a resume does not count it twice");
  deedArea(gw, "dungeon"); assert.equal(w.deeds.counts["power-aegis"], 1);
});

test("a deed done with its gate met opens its quest there and then: banner, spider line and beat, Journal, compass offered", () => {
  const s = pin(journey("OPEN", HIDDEN_DEEDS.quests.tempo.gate.tier), "tempo", "kill", "fire", 3), g = game(s);
  assert.ok(!questOpen(s, "tempo"), "below the giver's gate: not open");
  times(2, () => deedEvent(g, "kill", "fire")); assert.ok(!questOpen(s, "tempo"));
  deedEvent(g, "kill", "fire");
  assert.ok(questOpen(s, "tempo"), "opened by the deed"); assert.equal(questState(s, "tempo").by, "deed");
  const n = g.questNotices.find((q) => q.title === DEED_WORDS.banner); assert.ok(n, "DEED UNCOVERED"); assert.equal(n.kind, "deed"); assert.ok(n.detail.includes(QUESTS.tempo.title));
  assert.equal(n.say, DEED_VOICE.fire.found, "the spider's line, spoken when its voice is on"); assert.ok(g.message.includes(DEED_VOICE.fire.found));
  assert.ok(g.relicHunt.deedBeat > 0 && g.relicHunt.glow === 1, "the spider's beat: a short timer, a glint");
  assert.equal(g.relicOffer?.follow?.id, "progress:tempo", "the compass offered"); const r = g.huntRelic(); assert.ok(r.ok); assert.equal(s.guidance.follow.id, "progress:tempo");
  const J = s.narrative.journal; const deed = J.find((j) => j.recordId === "deed:tempo"); assert.equal(deed.title, "Deeds"); assert.ok(deed.text.startsWith(deedWords(s, "tempo").name));
  assert.equal(J.filter((j) => j.recordId === "quest:tempo:open").length, 1);
  assert.ok(questTalk(s, "vendor-vela").startsWith(DEED_WORDS.giver), "Vela knows it is already open");
});

test("felt: done below its gate, the spider says it stirs; it opens the moment the gate is met, announced then", () => {
  const s = pin(journey("FELT", 0), "blade-stream", "elite", "fire", 2), g = game(s);
  deedEvent(g, "elite", "fire"); deedEvent(g, "elite", "fire");
  assert.ok(!questOpen(s, "blade-stream")); assert.ok("blade-stream" in s.deeds.felt, "felt");
  const n = g.questNotices.find((q) => q.title === DEED_WORDS.stirs); assert.ok(n); assert.equal(n.say, DEED_VOICE.fire.felt);
  assert.ok(s.narrative.journal.some((j) => j.recordId === "deed:blade-stream"), "named once done");
  g.questNotices = []; settleDeeds(g); assert.equal(g.questNotices.length, 0, "told once");
  s.perception.aperture = band(HIDDEN_DEEDS.quests["blade-stream"].gate.tier); g.settleQuests();
  assert.ok(questOpen(s, "blade-stream")); assert.equal(questState(s, "blade-stream").by, "deed");
  const up = g.questNotices.find((q) => q.title === DEED_WORDS.banner); assert.ok(up); assert.equal(up.say, DEED_VOICE.fire.ready);
  assert.ok(!g.questNotices.some((q) => q.title !== DEED_WORDS.banner && q.detail?.includes(QUESTS["blade-stream"].title)), "no giver banner as well");
});

test("no double opening: the giver first, then the deed (and the deed first, then the giver's gate)", () => {
  const s = pin(journey("GIVER", QUESTS.tempo.gate.tier), "tempo", "kill", "fire", 2), g = game(s);
  assert.ok(questOpen(s, "tempo"), "the giver opened it"); assert.ok(!questState(s, "tempo").by);
  const at = questState(s, "tempo").at; g.questNotices = [];
  deedEvent(g, "kill", "fire"); deedEvent(g, "kill", "fire");
  assert.equal(questState(s, "tempo").at, at, "the same record"); assert.ok(!questState(s, "tempo").by);
  assert.equal(s.narrative.journal.filter((j) => j.recordId === "quest:tempo:open").length, 1);
  assert.ok(g.questNotices.some((q) => q.title === DEED_WORDS.banner && q.detail.includes("already")), "the deed told for itself");
  assert.ok("tempo" in s.deeds.opened); assert.ok(!deedDue(s, "tempo", 20));
  // the other way: the deed first, then the giver's gate reached
  const d = pin(journey("GIVER2", HIDDEN_DEEDS.quests.tempo.gate.tier), "tempo", "kill", "fire", 1), h = game(d);
  deedEvent(h, "kill", "fire"); assert.ok(questOpen(d, "tempo")); h.questNotices = [];
  d.perception.aperture = band(QUESTS.tempo.gate.tier); h.settleQuests();
  assert.ok(!h.questNotices.some((q) => q.detail?.includes(QUESTS.tempo.title)), "the giver's opening does not fire again");
  assert.equal(d.narrative.journal.filter((j) => j.recordId === "quest:tempo:open").length, 1);
});

test("held or earned abilities: the deed no longer counts and never opens; Classic's rules are respected", () => {
  const s = pin(journey("HELD", 10), "tempo", "kill", "fire", 2); s.feats.earned = { ...(s.feats.earned || {}), [QUESTS.tempo.ability]: { route: "b" } };
  const g = game(s); assert.ok(!deedLive(s, "tempo"));
  times(5, () => deedEvent(g, "kill", "fire")); assert.equal(s.deeds.counts.tempo || 0, 0); assert.ok(!questOpen(s, "tempo")); assert.equal(g.questNotices.length, 0);
  assert.deepEqual(deedsKnown(s), []);
  const k = pin(journey("KEPT", 10), "arc-wave", "chest", "water", 1); k.progression.kept = [...(k.progression.kept || []), QUESTS["arc-wave"].ability];
  const gk = game(k); deedEvent(gk, "chest", "water"); assert.ok(!questOpen(k, "arc-wave"));
  // Classic: a quest is an extra route only while Classic's own rules do not give its ability (quests.ts questDue)
  const c: any = startJourney(Object.assign(freshSave(), { seed: "CLASSIC" }), { mode: 0 }); c.perception.aperture = band(5);
  const gc = game(c); pin(c, "tempo", "kill", "fire", 1); const live = deedLive(c, "tempo"); deedEvent(gc, "kill", "fire");
  assert.equal(questOpen(c, "tempo"), live, "opens only where Classic's rules do not already give it");
});

test("murmurs at about half way and nearly there, at most once each, never naming the count or the reward", () => {
  const s = pin(journey("HINT"), "tempo", "kill", "fire", 10), g = game(s), hints = [];
  for (let i = 0; i < 9; i++) { const r = deedEvent(g, "kill", "fire"); for (const m of r || []) if (m.kind === "hint") hints.push([i + 1, m.level, g.message]); }
  assert.deepEqual(hints.map((h) => [h[0], h[1]]), [[5, 0], [9, 1]]);
  assert.equal(hints[0][2], DEED_WORDS.murmur(DEED_VOICE.fire.murmur[0])); assert.ok(!/\d/.test(hints[1][2]));
  assert.ok(!hints.some((h) => h[2].includes(QUESTS.tempo.name) || h[2].includes(QUESTS.tempo.title)));
  assert.deepEqual(g.spiderSay, DEED_VOICE.fire.murmur.slice(0, 2), "queued for the voice");
  assert.equal(s.deeds.hints.tempo, 2); const again = game(deserializeSave(serializeSave(s))); assert.equal(again.save.deeds.hints.tempo, 2, "kept: never said twice");
  // a jump past both marks says the later only
  const j = pin(journey("JUMP"), "tempo", "kill", "fire", 2); const r = deedTally(j, "kill", "fire", () => true); assert.deepEqual(r, [{ id: "tempo", kind: "hint", level: 0 }]);
  // with no spider the deed still counts, silently
  const q = pin(journey("QUIET", 0, false), "tempo", "kill", "fire", 10), gq = game(q); times(6, () => deedEvent(gq, "kill", "fire")); assert.equal(q.deeds.counts.tempo, 6); assert.ok(!gq.spiderSay?.length);
});

test("save: normalised in freshSave and migrateSave, unknown fields kept, an old save gets deeds from zero", () => {
  const f: any = freshSave(); assert.deepEqual(Object.keys(f.deeds).sort(), ["counts", "done", "felt", "hints", "opened", "picks", "v"]);
  const old: any = freshSave(); old.seed = "OLD"; delete old.deeds;
  const m = migrateSave(JSON.parse(JSON.stringify(old))); assert.equal(m.deeds.v, 1); assert.deepEqual(m.deeds.counts, {}); assert.equal(m.deeds.picks, null);
  assert.deepEqual(deedPicks(m), deedPick("OLD"), "picks on first read");
  const raw: any = freshSave(); raw.seed = "MESSY";
  raw.deeds = { v: 1, picks: { ...deedPick("MESSY"), future: { on: "dance", family: "moon", n: 3 } }, counts: { tempo: "7", "arc-wave": -3, nope: 4 }, hints: { tempo: 9 }, felt: { tempo: 12.7 }, done: { nope: 1 }, opened: {}, extra: { keep: true } };
  const n = migrateSave(JSON.parse(JSON.stringify(raw)));
  assert.equal(n.deeds.counts.tempo, 7); assert.ok(!("arc-wave" in n.deeds.counts)); assert.ok(!("nope" in n.deeds.counts));
  assert.equal(n.deeds.hints.tempo, HIDDEN_DEEDS.hints.length); assert.equal(n.deeds.felt.tempo, 12); assert.deepEqual(n.deeds.done, {});
  assert.deepEqual(n.deeds.extra, { keep: true }, "unknown fields kept"); assert.deepEqual(n.deeds.picks.future, raw.deeds.picks.future, "unknown picks kept");
  const bad: any = freshSave(); bad.deeds = { picks: { tempo: { on: "dance" } } }; assert.equal(ensureHiddenDeeds(bad).picks, null, "broken picks are made again from the seed");
  assert.equal(n.version, 14, "schema unchanged");
});

test("exact resume: a journey saved part way counts on exactly as one never saved", () => {
  const mk = () => pin(pin(journey("RESUME", 4), "tempo", "kill", "fire", 6), "glyph-mine", "chest", "desert", 3);
  const a = mk(), ga = game(a); times(4, () => deedEvent(ga, "kill", "fire")); deedEvent(ga, "chest", "desert");
  const b = deserializeSave(serializeSave(a)), gb = game(b); assert.deepEqual(b.deeds, a.deeds);
  for (const g of [ga, gb]) { times(2, () => deedEvent(g, "kill", "fire")); times(2, () => deedEvent(g, "chest", "desert")); }
  assert.deepEqual(gb.save.deeds.counts, ga.save.deeds.counts); assert.deepEqual(Object.keys(gb.save.deeds.done).sort(), Object.keys(ga.save.deeds.done).sort());
  assert.equal(questOpen(b, "tempo"), questOpen(a, "tempo")); assert.equal(questOpen(b, "tempo"), true);
});

test("the spider never reveals a deed not yet done: my_progress, the local answers; done deeds are listed", () => {
  const s = pin(journey("SECRET", 3), "tempo", "kill", "fire", 4), g = game(s); times(3, () => deedEvent(g, "kill", "fire"));
  const name = deedWords(s, "tempo").name, words = JSON.stringify(myProgress(s)) + runHunterTool(s, "my_progress", {});
  assert.ok(!words.includes(name) && !words.includes("fire"), "nothing of the undone deed"); assert.deepEqual(myProgress(s).deedsDone, []);
  for (const q of ["what deeds are there?", "my deeds", "any hidden deeds?"]) { const a = localAnswer(s, q); assert.equal(a.intent, "deeds"); assert.equal(a.text, "My vision is occluded."); }
  deedEvent(g, "kill", "fire");
  assert.ok(myProgress(s).deedsDone[0].startsWith(name)); const a = localAnswer(s, "my deeds"); assert.ok(a.text.includes(name) && a.text.includes(QUESTS.tempo.title) && a.text.endsWith("my vision is occluded."));
  const other = deedWords(s, "glyph-mine").name; assert.ok(!localAnswer(s, "my quests").text.includes(other), "the others stay hidden");
});

test("Part B: quest lines to come within reach (who and what opens them), occluded beyond; threads under way with a nudge", () => {
  const s = journey("PARTB", 5), p = myProgress(s);
  assert.ok(p.questsAhead.some((l) => l === `Vela has work for you once you reach ${APERTURE_BANDS[6].name} (tier 6).`), p.questsAhead.join(" | "));
  assert.ok(p.questsAhead.some((l) => l.startsWith("Oren has work for you once")));
  assert.ok(!p.questsAhead.some((l) => l.includes("tier 11") || l.includes("tier 13")), "beyond reach: not told");
  assert.equal(p.questsBeyond, "My vision is occluded.");
  assert.ok(!p.questsAhead.some((l) => /Tempo|Blade Stream|Arc Wave|Glyph Mine/.test(l)), "never the reward");
  const id = THREAD_ORDER.find((t) => THREADS[t].pieces.length > 2); s.lore.threads = { ...(s.lore.threads || {}), [id]: ["dungeon:x:g1:3:4:a"] };
  const t = myProgress(s).threadsStarted; assert.ok(t.some((l) => l.startsWith(`"${THREADS[id].title}": 1 of ${THREADS[id].pieces.length} found`)), t.join(" | "));
  const ans = localAnswer(s, "my quests").text; assert.ok(ans.includes("Still to come: ") && ans.includes("Vela has work for you") && ans.includes("Threads under way") && ans.endsWith("my vision is occluded."));
  // an open quest is no longer "to come"
  const g = game(journey("PARTB2", 6)); assert.ok(questOpen(g.save, "tempo")); assert.ok(!myProgress(g.save).questsAhead.some((l) => l.includes("(tier 6)")), "Vela's Tempo is open now; only her later work (tier 8) is still to come");
  const before = JSON.stringify(s); myProgress(s); localAnswer(s, "my quests"); assert.equal(JSON.stringify(s), before, "read only");
});

// Presentation polish (2026-12-12): the spider's beat (a crouch before each hop, a smaller second hop, a landing squash, the glint),
// a turn that eases, Reduced Motion's glint only, and one bound draw (no closure a frame).
test("polish: the spider's beat crouches, hops and lands with a squash; Reduced Motion keeps the glint only; its draw is one bound function", async () => {
  const { relicSpiderPresentation, relicSpiderDraw, drawRelicSpider } = await import("../src/relic-hunter-render.ts");
  const s = pin(journey("BEAT", HIDDEN_DEEDS.quests.tempo.gate.tier), "tempo", "kill", "fire", 1), g = game(s); s.relicHunt.spider.owned = true;
  deedEvent(g, "kill", "fire"); const S = g.relicHunt, L = S.deedBeatLen; assert.ok(L > 0 && S.deedBeat === L);
  const at = (u, pres = {}) => { S.deedBeat = L * (1 - u); g.presentation = pres; const p = relicSpiderPresentation(g); return { up: p.up, sq: p.sq }; };
  const rest = at(0).up;
  assert.ok(at(.05).sq > 0 && at(.05).up <= rest + 1e-9, "a crouch first: anticipation, no lift yet");
  const crest1 = at(.3).up - rest, crest2 = at(.8).up - rest; assert.ok(crest1 > .1 && crest2 > .05 && crest2 < crest1, `two hops, the second smaller (${crest1}, ${crest2})`);
  assert.ok(at(.49).sq > 0, "the landing squashes");
  for (const u of [.05, .3, .8]) { const r = at(u, { reduceMotion: true }); assert.equal(r.up, rest, "Reduced Motion: no hop"); assert.equal(r.sq, 0); }
  const calls = { n: 0 }, ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => { calls.n++; }), set: (t, k, v) => { t[k] = v; return true; } });
  g.presentation = {}; S.deedBeat = L * .9; const d1 = relicSpiderDraw(ctx, g, 32, 1000), f1 = d1.fn, d2 = relicSpiderDraw(ctx, g, 32, 1016);
  assert.equal(d1, d2); assert.equal(d2.fn, f1, "the same function every frame: no closure allocated"); assert.doesNotThrow(() => d2.fn()); assert.ok(calls.n > 20, "it drew, glint and all");
  for (const pres of [{ reduceMotion: true }, { effectiveQuality: "low" }]) { g.presentation = pres; assert.ok(drawRelicSpider(ctx, g, 32, 1032)); }
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8"); assert.match(css, /#eventBanner\.deed span\{text-wrap:balance\}/);
});
