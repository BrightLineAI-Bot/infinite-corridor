// Relic Hunter "Talk", phase 1 (docs/hunter-talk-design.md; Tim, 2026-12-11): the shared-moments book (recorded only while the spider
// is owned, from counters the game keeps; capped with landmarks kept; exact on resume) and what the spider knows (buildSpiderMemory:
// deterministic, at most 8 KB, inactive before the spider is owned, and never reading the journey's stored areas, digging, codex or
// Atlas, proved with a Proxy that throws).
import test from "node:test";
import assert from "node:assert/strict";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { HUNTER_MOMENTS, ensureHunterMoments, recordMoment, trimMoments, closeCallStep, isLandmark } from "../src/hunter-moments.ts";
import { momentsPoll, trackRegion, trackView, hunterTrack } from "../src/hunter-watch.ts";
import { buildSpiderMemory, HUNTER_MEMORY } from "../src/hunter-memory.ts";

function owned(seed = "HUNTER-TALK") {
  const save: any = freshSave(); save.seed = seed; save.playSeconds = 1000; save.level = 9; save.hp = 80; save.maxHp = 100;
  save.relicHunt.spider.owned = true; save.worldFlags.deaths = 3;
  save.worldBeasts = { voidWalker: { cycle: 1, cooldown: 0, active: null, slain: 0, escaped: 0 }, mountainTurtle: { cycle: 2, cooldown: 0, active: { rx: 14, ry: 2, tries: 1 }, slain: 2, escaped: 1 } };
  return save;
}
const here = (t, extra = {}) => ({ t, rx: 14, ry: 2, region: "the Pale Reaches", type: "frost", typeName: "Frostlands", place: "", ...extra });
const live = { area: "overworld", rx: 14, ry: 2, hp: 80, maxHp: 100 };
const track = { region: "the Pale Reaches", type: "frost", typeName: "Frostlands", regionSeconds: 1500, fromStart: true, regionNewSections: 2, sessionSeconds: 1500, newRegion: false, itinerary: [{ name: "the Hollow Weald", typeName: "Deepwood", seconds: 900, partial: true }] };

test("a fresh journey has an empty book; nothing is recorded before the spider is owned", () => {
  const save: any = freshSave();
  assert.deepEqual(save.relicHunt.moments, { v: 1, since: null, list: [], mark: null });
  assert.deepEqual(momentsPoll(save, here(10)), []);
  assert.equal(recordMoment(save, "beast", "nothing"), null);
  assert.equal(save.relicHunt.moments.list.length, 0);
  const m = buildSpiderMemory(save, live, track, null);
  assert.equal(m.text, ""); assert.deepEqual(m.facts, { owned: false });
});

test("the first look after it wakes begins the book: one 'met' landmark, nothing from before counted", () => {
  const save = owned(), out = momentsPoll(save, here(1000));
  assert.equal(out.length, 1); assert.equal(out[0].k, "met"); assert.ok(isLandmark(out[0]));
  assert.equal(save.relicHunt.moments.since, 1000);
  assert.equal(save.relicHunt.moments.mark.slain.mountainTurtle, 2); // the two turtles slain before it woke are the mark, not moments
  assert.deepEqual(momentsPoll(save, here(1010)), []); // nothing changed
});

test("moments are recorded from the counters: beasts, escapes, deaths, clears, the Deep, quests, threads, regions, levels", () => {
  const save = owned(); momentsPoll(save, here(1000));
  save.worldBeasts.voidWalker.slain = 1; save.worldBeasts.mountainTurtle.slain = 3; save.worldBeasts.mountainTurtle.escaped = 2;
  save.worldFlags.deaths = 4; save.lastDeath = { schema: 1, sequence: 4, areaKind: "overworld", rx: 15, ry: 2, x: 3, y: 4, label: "Section 15, 2", cause: "combat", valid: true };
  save.consequences.dungeons["dungeon:X:g1:15:2:a"] = { resolved: true };
  save.theDeep = { record: 1, shafts: {} };
  save.quests.open["essence-walk"] = { state: "done", at: 1, steps: {}, places: [] };
  save.lore.threads = { lamplighter: [1, 2, 3, 4, 5, 6].map((i) => `d${i}`) };
  save.level = 10;
  const out = momentsPoll(save, here(1100, { type: "fog", typeName: "Fog moors", region: "the Grey Moor", place: "" }));
  const kinds = out.map((m) => m.k).sort();
  assert.deepEqual(kinds, ["beast", "beast", "clear", "death", "deep", "escaped", "level", "quest", "region", "thread"]);
  const first = out.find((m) => /first kill/.test(m.text)); assert.equal(first.w, HUNTER_MOMENTS.kinds.beast.first); assert.match(first.text, /Void Walker/);
  const death = out.find((m) => m.k === "death"); assert.equal(death.rx, 15); assert.match(death.text, /combat/);
  assert.equal(out.find((m) => m.k === "deep").w, HUNTER_MOMENTS.kinds.deep.first);
  for (const m of out) { assert.ok(m.text.length <= HUNTER_MOMENTS.text); assert.deepEqual(Object.keys(m).sort(), ["k", "region", "rx", "ry", "t", "text", "w"]); }
  assert.deepEqual(momentsPoll(save, here(1110, { type: "fog" })), []); // each told once
  save.level = 12; assert.deepEqual(momentsPoll(save, here(1120, { type: "fog" })), []); // only every 5 levels
});

test("a close call: below 10% and back above 40% with no death between; debounced", () => {
  const S = { low: false, deaths: 0 };
  assert.equal(closeCallStep(S, 50, 100, 0), false);
  assert.equal(closeCallStep(S, 8, 100, 0), false); assert.equal(S.low, true);
  assert.equal(closeCallStep(S, 30, 100, 0), false);
  assert.equal(closeCallStep(S, 45, 100, 0), true); assert.equal(S.low, false);
  closeCallStep(S, 5, 100, 0); assert.equal(closeCallStep(S, 100, 100, 1), false, "a death between is no close call");
  const save = owned(); momentsPoll(save, here(1000));
  assert.ok(recordMoment(save, "closeCall", "close", here(2000)));
  assert.equal(recordMoment(save, "closeCall", "close again", here(2000 + HUNTER_MOMENTS.kinds.closeCall.debounce - 1)), null);
  assert.ok(recordMoment(save, "closeCall", "later", here(2000 + HUNTER_MOMENTS.kinds.closeCall.debounce)));
});

test("the book is capped at 300; ordinary moments roll off first and landmarks are kept", () => {
  const save = owned(); momentsPoll(save, here(0));
  for (let i = 0; i < 500; i++) recordMoment(save, i % 25 === 0 ? "quest" : "clear", `m${i}`, here(i + 1));
  const list = save.relicHunt.moments.list;
  assert.equal(list.length, HUNTER_MOMENTS.cap);
  assert.equal(list.filter(isLandmark).length, 1 + 20, "the met moment and all twenty quests are kept");
  assert.equal(list[list.length - 1].text, "m499");
  for (let i = 1; i < list.length; i++) assert.ok(list[i].t >= list[i - 1].t, "kept in order");
  // more landmarks than landmarkMax: the oldest landmark goes
  const marks = Array.from({ length: HUNTER_MOMENTS.cap + 10 }, (_, i) => ({ k: "quest", t: i, rx: 0, ry: 0, region: "", text: `q${i}`, w: 9 }));
  trimMoments(marks); assert.equal(marks.length, HUNTER_MOMENTS.cap); assert.equal(marks[0].text, "q10");
});

test("the book is exact on resume, normalised in migrateSave, unknown fields kept", () => {
  const save = owned(); momentsPoll(save, here(1000));
  recordMoment(save, "beast", "We slew it", here(1200)); save.relicHunt.moments.list[1].extra = "kept"; save.relicHunt.moments.later = { x: 1 };
  const back = migrateSave(deserializeSave(serializeSave(save)));
  assert.deepEqual(back.relicHunt.moments, save.relicHunt.moments);
  assert.equal(back.relicHunt.moments.list[1].extra, "kept"); assert.deepEqual(back.relicHunt.moments.later, { x: 1 });
  // junk is dropped, long text cut, and an old journey without a book gets an empty one
  const raw = JSON.parse(JSON.stringify(save)); raw.relicHunt.moments.list.push({ k: "", t: 1 }, { k: "beast", t: "x", w: 1 }, { k: "beast", t: 5, w: 2, text: "y".repeat(300) });
  const m = migrateSave(raw).relicHunt.moments; assert.equal(m.list.length, 3); assert.equal(m.list[2].text.length, HUNTER_MOMENTS.text);
  const old = JSON.parse(JSON.stringify(save)); delete old.relicHunt.moments;
  assert.deepEqual(migrateSave(old).relicHunt.moments, { v: 1, since: null, list: [], mark: null });
  assert.equal(ensureHunterMoments({}), null);
});

test("the region tracker: time in a region, the road behind, 'since I began paying attention'", () => {
  const T = { ...hunterTrack, began: null, itinerary: [] };
  trackRegion(T, { t: 100, id: "a", region: "the Hollow Weald", type: "forest", typeName: "Deepwood" }, 10);
  let v = trackView(T, 700, 12); assert.equal(v.regionSeconds, 600); assert.equal(v.fromStart, true); assert.equal(v.regionNewSections, 2);
  trackRegion(T, { t: 800, id: "b", region: "the Pale Reaches", type: "frost", typeName: "Frostlands" }, 14);
  v = trackView(T, 1000, 15); assert.equal(v.region, "the Pale Reaches"); assert.equal(v.regionSeconds, 200); assert.equal(v.fromStart, false); assert.equal(v.newRegion, true);
  assert.deepEqual(v.itinerary, [{ name: "the Hollow Weald", typeName: "Deepwood", seconds: 700, partial: true }]);
  const save = owned(); momentsPoll(save, here(1000));
  assert.match(buildSpiderMemory(save, live, track, null).text, /since I began paying attention/);
});

test("the memory is deterministic, labelled and short", () => {
  const save = owned(); momentsPoll(save, here(1000)); save.worldBeasts.voidWalker.slain = 1; momentsPoll(save, here(1100));
  const a = buildSpiderMemory(save, live, track, null), b = buildSpiderMemory(JSON.parse(JSON.stringify(save)), { ...live }, JSON.parse(JSON.stringify(track)), null);
  assert.equal(a.text, b.text); assert.equal(a.hash, b.hash); assert.deepEqual(a.facts, b.facts);
  // key order does not matter
  const shuffled = JSON.parse(JSON.stringify(save)); shuffled.worldBeasts = Object.fromEntries(Object.entries(shuffled.worldBeasts).reverse());
  assert.equal(buildSpiderMemory(shuffled, live, track, null).text, a.text);
  for (const label of ["Place", "Time here", "Recent road", "Heading", "The Wayfarer", "Deaths", "World beasts", "Crossings", "Quests", "Threads", "People", "Me", "Shared moments", "Since we last spoke", "Mood"]) assert.match(a.text, new RegExp(`^${label}: `, "m"), label);
  assert.match(a.text, /Void Walker 1 slain/); assert.match(a.text, /Our first kill of the Void Walker/);
  assert.match(a.text, /we have not spoken before/);
  // since we last spoke, and the mood it gives
  save.worldFlags.deaths = 5; save.playSeconds = 1600;
  const c = buildSpiderMemory(save, live, track, a.facts);
  assert.match(c.text, /Since we last spoke: 10 min of play; 2 deaths/); assert.equal(c.facts.mood, "shaken");
});

test("the memory is capped at 8 KB however much the journey holds", () => {
  const save = owned(); momentsPoll(save, here(1000));
  for (let i = 0; i < 400; i++) recordMoment(save, i % 3 ? "clear" : "quest", "é".repeat(100), here(1000 + i));
  save.narrative.journal = Array.from({ length: 2000 }, (_, i) => ({ title: `T${i}`, text: "ü".repeat(900) }));
  for (const id of ["vendor-vela", "warden-oren", "keeper-sela"]) save.consequences.npcs[id] = { hp: 0, status: "dead", disposition: "hostile" };
  save.worldBeasts = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`beast${i}`, { slain: i, escaped: i }]));
  const big = { ...track, region: "R".repeat(5000), itinerary: Array.from({ length: 50 }, () => ({ name: "N".repeat(500), seconds: 1 })) };
  const m = buildSpiderMemory(save, { ...live, place: "P".repeat(5000) }, big, null);
  assert.ok(new TextEncoder().encode(m.text).length <= HUNTER_MEMORY.maxBytes, `${new TextEncoder().encode(m.text).length} bytes`);
  assert.match(m.text, /^Place: /);
});

test("the memory never reads the stored areas, digging, the codex or the Atlas", () => {
  const save = owned(); momentsPoll(save, here(1000)); save.worldBeasts.voidWalker.slain = 1; momentsPoll(save, here(1100));
  const trap = (name) => new Proxy({}, { get(_, k) { throw new Error(`read ${name}.${String(k)}`); }, ownKeys() { throw new Error(`listed ${name}`); }, has() { throw new Error(`asked ${name}`); } });
  const session = new Proxy({ ...save.session, areas: undefined }, { get(t, k) { if (k === "areas") throw new Error("read session.areas"); return t[k]; }, ownKeys() { throw new Error("listed session"); } });
  const guarded = new Proxy({ ...save, session, digging: trap("digging"), codex: trap("codex"), atlas: trap("atlas") }, {
    get(t, k) { if (k === "digging" || k === "codex" || k === "atlas") throw new Error(`read save.${String(k)}`); return t[k]; },
    ownKeys() { throw new Error("listed the save"); },
  });
  const m = buildSpiderMemory(guarded, live, track, null);
  assert.equal(m.text, buildSpiderMemory(save, live, track, null).text);
  assert.ok(m.text.length > 0);
});
