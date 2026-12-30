// Relic leads and the Relic Hunter (relic-hunter.ts, relic-hunter-run.ts; Tim, 2026-12-09): the drought and tracker leads, their
// rate limit and that they point only at finds that exist and wait; the spider's perch, its side as the Wayfarer turns, the hunt
// lock and the second relic's notice, re-validation, levelling, sensing in dungeons, digs and Pentagons, save and exact resume,
// and the Proving Ground's isolation.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { rumourLeads, liveRumours, RUMOURS } from "../src/leads.ts";
import { RELIC_LEADS, RELIC_HUNTER, RELIC_RECORDS, ensureRelicHunt, relicLeadDue, relicLeadTold, relicLeadLive, relicFoundCount, relicFindsTick, relicSide, relicBand, hunterLevel, hunterStats, hunterGain, registerRelicSource, relicClass, areaSection, wayWords, findRecord, relicHunterState, senseRelic, revalidateLock } from "../src/relic-hunter.ts";
import { createLabFixture, scenariosForLab, LABORATORIES } from "../src/proving-ground-labs.ts";
import { APERTURE_THRESHOLDS } from "../src/world.ts";
import { regionRecord } from "../src/region-leads.ts";

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const flat = () => ({ width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "savannaGrass", elev: 0, blocked: false })), objects: [], enemySpawns: [] });
const explore = (save, n, from = 0) => { for (let i = from; i < from + n; i++) save.explored[`${1000 + i},${1000}`] = true; };
function withFinds(seed = "RELIC-LEADS") {
  const save: any = freshSave(); save.seed = seed; save.explored = {};
  save.skyHammer = { v: 1, unlocked: false, finds: [{ t: 0, i: 0, rx: 6, ry: -2, state: "waiting" }, { t: 1, i: 0, rx: -9, ry: 3, state: "waiting" }] };
  save.driversWhip = { v: 1, find: { v: 1, i: 0, rx: 20, ry: 5, state: "waiting" } };
  delete save.relicHunt; ensureRelicHunt(save); return save;
}
// 2026-12-21: the spider follows one focus at any distance (tests/spider-significant.test.ts); these tests watch what it does
// with the relics of one flat area, so nothing else waits anywhere (`noSites`).
function noSites(save) {
  for (const k of Object.keys(save)) { const r = save[k]; if (!r || typeof r !== "object" || Array.isArray(r)) continue; if ("find" in r) r.find = null; if (Array.isArray(r.finds)) r.finds = []; if ("injectorFind" in r) r.injectorFind = null; if ("clampFind" in r) r.clampFind = null; }
  if (save.relicHunt?.region) save.relicHunt.region.sites = [];
}
function world(level = 1, seed = "RELIC-SPIDER") {
  const save: any = freshSave(); save.seed = seed;
  const g: any = new Game(save, 0); noSites(save); g.map = flat(); g.enemies = []; g.builds = []; g.projectiles = [];
  Object.assign(g.player, { x: 16, y: 16, facing: "up", hp: 100, stamina: 100, lastMoveVector: { x: 0, y: -1 } });
  const sp = save.relicHunt.spider; Object.assign(sp, { owned: true, out: true, perched: true, xp: RELIC_HUNTER.levels[level - 1].xp, level, lock: null });
  g.relicHunt = null; return { g, save, sp };
}
const relic = (id, x, y, kind = "fallenStar") => ({ id, kind, name: id, x, y, state: "closed", actions: ["open"] });
function run(g, ms, from = 1000) { let t = from; for (; t < from + ms; t += 50) g.update(.05, idle, t + 50); return t; }

test("the data lives in tables: drought, gap, tracker, levels (wider and finer each level)", () => {
  assert.ok(RELIC_LEADS.drought > RELIC_LEADS.gap && RELIC_LEADS.gap > 0);
  const L = RELIC_HUNTER.levels; assert.ok(L.length >= 4);
  for (let i = 1; i < L.length; i++) { assert.ok(L[i].xp > L[i - 1].xp); assert.ok(L[i].tiles >= L[i - 1].tiles); assert.ok(L[i].sections >= L[i - 1].sections); assert.ok(L[i].dirs >= L[i - 1].dirs); assert.ok(L[i].bands >= L[i - 1].bands); }
  assert.ok(L.at(-1).tiles > L[0].tiles && L.at(-1).dirs > L[0].dirs, "the last level senses farther and points truer");
  assert.equal(RELIC_RECORDS.length, 14); assert.equal(RUMOURS.relic.open({}), false, "never chosen by nextRumour");
  assert.equal(wayWords(1, 0), "east"); assert.equal(wayWords(0, -3), "north"); assert.equal(wayWords(-2, 2), "south-west");
});

test("the drought lead: none before RELIC_LEADS.drought dry sections, then one at the nearest waiting find", () => {
  const save = withFinds(); assert.equal(save.relicHunt.drought.mark, 0); assert.equal(save.relicHunt.leads.at, 0);
  explore(save, RELIC_LEADS.drought - 1); assert.equal(relicLeadDue(save, 0, 0, 0), null, "not yet dry long enough");
  explore(save, 1, RELIC_LEADS.drought - 1); const lead = relicLeadDue(save, 0, 0, 0);
  assert.ok(lead); assert.equal(lead.cause, "drought"); assert.equal(lead.kind, "relic"); assert.deepEqual([lead.rx, lead.ry], [6, -2], "the nearest waiting find");
  assert.match(lead.text, /east/); assert.ok(!/Sky Crash|hammer/i.test(lead.text), "a hint, never the item's name");
  assert.equal(relicLeadLive(save, lead), true);
  save.skyHammer.finds[0].state = "opened"; assert.equal(relicLeadLive(save, lead), false, "taken: the lead is spent");
  assert.equal(relicLeadDue(save, 0, 0, 0)?.rx, -9, "the next nearest still waiting");
});

test("leads point only at real, unfound placements: nothing waiting, nothing told; opened and unplaced finds are skipped", () => {
  const save = withFinds(); for (const f of save.skyHammer.finds) f.state = "opened"; save.driversWhip.find.state = "opened";
  save.plagueMines = { v: 1, find: { v: 1, i: 0, state: "none" } }; // no placement: never a target
  explore(save, 200); assert.equal(relicLeadDue(save, 0, 0, 5), null);
  save.driversWhip.find.state = "waiting"; const lead = relicLeadDue(save, 0, 0, 5); assert.deepEqual([lead.field, lead.rx, lead.ry], ["driversWhip", 20, 5]);
  save.driversWhip.find.rx = 60; assert.equal(relicLeadDue(save, 0, 0, 5), null, "beyond RELIC_LEADS.radius");
});

test("tracker leads: an Infinite tier passed whose find still waits, and a reliquary won and left unopened", () => {
  const save = withFinds(); explore(save, RELIC_LEADS.gap); // past the rate limit, far short of the drought
  assert.equal(relicLeadDue(save, 0, 0, RELIC_LEADS.tierBehind - 1), null, "the tier is not yet behind her");
  const t = relicLeadDue(save, 0, 0, RELIC_LEADS.tierBehind); assert.equal(t.cause, "tier"); assert.equal(t.t, 0); assert.deepEqual([t.rx, t.ry], [6, -2]);
  for (const f of save.skyHammer.finds) f.state = "opened";
  save.feats.reliquary.sites["dungeon:RELIC-LEADS:g1:4:-7:dungeon-g1-4--7-12345:vault"] = { kind: "horde", area: "dungeon:RELIC-LEADS:g1:4:-7:dungeon-g1-4--7-12345", x: 3, y: 3, state: "waiting" };
  const r = relicLeadDue(save, 0, 0, 0); assert.equal(r.cause, "reliquary"); assert.deepEqual([r.rx, r.ry], [4, -7]); assert.equal(relicLeadLive(save, r), true);
  assert.equal(relicLeadDue(save, 0, 0, 0, false, "dungeon:RELIC-LEADS:g1:4:-7:dungeon-g1-4--7-12345"), null, "not while standing in its own area");
  save.feats.reliquary.sites["dungeon:RELIC-LEADS:g1:4:-7:dungeon-g1-4--7-12345:vault"].state = "opened"; assert.equal(relicLeadLive(save, r), false);
  assert.deepEqual(areaSection("overworld:3,-2"), { rx: 3, ry: -2 }); assert.deepEqual(areaSection("dungeon:S:g1"), { rx: 0, ry: 0 }); assert.equal(areaSection("seed-realm:x"), null);
});

test("the rate limit: one relic lead stands at a time, and RELIC_LEADS.gap new sections pass between two", () => {
  const save = withFinds(); explore(save, RELIC_LEADS.drought); const a = relicLeadDue(save, 0, 0, 0); relicLeadTold(save, a, 10);
  assert.equal(relicLeadDue(save, 0, 0, 0, true), null, "a live lead blocks the next");
  save.skyHammer.finds[0].state = "opened"; relicFindsTick(save);
  assert.equal(relicLeadDue(save, 0, 0, 0), null, "spent, but within the gap");
  explore(save, RELIC_LEADS.gap - 1, 500); assert.equal(relicLeadDue(save, 0, 0, 0), null);
  explore(save, RELIC_LEADS.drought, 900); assert.ok(relicLeadDue(save, 0, 0, 0), "past the gap and dry again");
  assert.equal(save.relicHunt.leads.told, 1); assert.equal(save.relicHunt.leads.history[0].id, a.id); assert.equal(save.relicHunt.leads.history[0].seconds, 10);
});

// Region Leads (2026-12-11): the game no longer tells the drought lead (the triangulation gauge supersedes it; tests/region-leads.test.ts),
// so this game-level check uses a tracker lead (a tier passed).
test("in the game: a lead is a banner, a quiet Journal lead with an Atlas area, and the spider wakes with the first find", () => {
  const save: any = withFinds("RELIC-GAME"); save.perception = { ...save.perception, aperture: APERTURE_THRESHOLDS[RELIC_LEADS.tierBehind - 1] }; regionRecord(save).welcome = "done"; const g: any = new Game(save, 0); g.questNotices = [];
  explore(save, RELIC_LEADS.drought); g.loadArea("overworld");
  assert.ok(!g.questNotices.some((q) => q.title === RELIC_LEADS.banner), "told as the journey opens: held until play begins, so the arrival's banners do not cover it");
  run(g, (RELIC_LEADS.startDelay - 1) * 1000); assert.ok(!g.questNotices.some((q) => q.title === RELIC_LEADS.banner), "still held");
  run(g, 2000, 1000 + RELIC_LEADS.startDelay * 1000);
  const notice = g.questNotices.find((q) => q.title === RELIC_LEADS.banner); assert.ok(notice, "RELIC LEAD IDENTIFIED");
  const row = rumourLeads(save).find((r) => r.title === RELIC_LEADS.name); assert.ok(row?.zone, "the Journal's Leads, with its area"); assert.ok(row.zone.site);
  const live = liveRumours(save).filter((r) => r.kind === "relic"); assert.equal(live.length, 1);
  const rec = findRecord(save, live[0].field, Number.isInteger(live[0].t) ? live[0].t : -1); assert.equal(rec.state, "waiting", "a real placement the game made, still waiting"); assert.deepEqual([rec.rx, rec.ry], [live[0].rx, live[0].ry]);
  assert.equal(live[0].cause, "tier", "a tracker lead (the drought is the gauge's now)");
  g.questNotices = []; g.loadArea("overworld"); assert.ok(!g.questNotices.some((q) => q.title === RELIC_LEADS.banner), "one at a time");
  assert.equal(save.relicHunt.spider.owned, false);
  rec.state = "opened"; g.loadArea("overworld");
  assert.equal(save.relicHunt.spider.owned, true, "the first relic-class find wakes it"); assert.ok(g.questNotices.some((q) => q.title === RELIC_HUNTER.name.toUpperCase()));
  assert.ok(!liveRumours(save).some((r) => r.kind === "relic" && r.id === live[0].id), "the lead's find taken: it is gone from the Journal"); // (2026-12-21: a tracker lead no longer waits RELIC_LEADS.gap, so the next tier find's may stand at once)
});

test("perched when nothing waits; it hops down and leads to its one focus, at any distance, and keeps it", () => {
  // 2026-12-21: range decides what it tells, never where it leads; a nearer relic appearing does not switch it (no hopping)
  const { g, sp } = world(); let t = run(g, 1200);
  assert.equal(g.relicHunt.mode, "perch"); assert.equal(sp.perched, true); assert.ok(Math.hypot(g.relicHunt.x - g.player.x, g.relicHunt.y - g.player.y) < 1e-9, "on her");
  g.map.objects.push(relic("far-star", 16 + hunterStats(1).tiles + 3, 16)); t = run(g, 1200, t); assert.equal(g.relicHunt.mode, "lead", "out of its telling range, still its focus"); assert.equal(g.relicHunt.target.name, "far-star");
  g.map.objects.push(relic("star", 24, 16)); t = run(g, 1200, t);
  assert.equal(g.relicHunt.mode, "lead"); assert.equal(sp.perched, false); assert.equal(g.relicHunt.target.name, "far-star", "the nearer one does not take it");
  const d = Math.hypot(g.relicHunt.x - g.player.x, g.relicHunt.y - g.player.y); assert.ok(Math.abs(d - RELIC_HUNTER.walk.offset) < .05, "walking beside her");
});

test("its side matches the target's bearing relative to her facing as she turns (left, right, ahead, behind)", () => {
  const S = { rel: 0, side: "", ux: 0, uy: 0 };
  const cases = [[{ x: 0, y: -1 }, "right"], [{ x: 0, y: 1 }, "left"], [{ x: 1, y: 0 }, "ahead"], [{ x: -1, y: 0 }, "behind"]];
  for (const [f, want] of cases) assert.equal(relicSide(f.x, f.y, 5, 0, 4, S).side, want, `facing ${JSON.stringify(f)}`);
  assert.equal(relicSide(0, -1, 5, -5, 4, S).side === "ahead" || relicSide(0, -1, 5, -5, 4, S).side === "right", true, "level 1 snaps the diagonal to a side");
  assert.equal(relicSide(0, -1, 5, -5, 8, S).side, "ahead-right", "level 3 tells the diagonal");
  const fine = relicSide(0, -1, 5, -2, 16, S); assert.ok(Math.abs(Math.atan2(fine.uy, fine.ux) - Math.atan2(-2, 5)) <= Math.PI / 16 + 1e-9, "16 directions: within half a step");
  // in the game, as the Wayfarer turns, its place keeps the target's side
  const { g } = world(); g.map.objects.push(relic("east-star", 24, 16)); let t = run(g, 1500);
  for (const [f, want] of cases) {
    g.player.lastMoveVector = f; t = run(g, 1500, t); const S2 = g.relicHunt;
    assert.equal(S2.side.side, want, `turning to ${JSON.stringify(f)}`);
    const ox = S2.x - g.player.x, oy = S2.y - g.player.y; assert.ok(ox > .9, "it stands toward the target, east of her, whichever way she faces");
  }
});

test("a hunt holds its target when a second relic comes into range, and the second is told without switching", () => {
  const { g, sp } = world(2); g.questNotices = []; g.map.objects.push(relic("first", 22, 16)); let t = run(g, 1200);
  assert.ok(g.questNotices.some((q) => q.title === RELIC_HUNTER.text.inRange)); assert.equal(g.relicOffer?.button, RELIC_HUNTER.text.hunt);
  assert.equal(g.huntRelic().ok, true); assert.equal(sp.lock?.object, "first"); assert.equal(g.relicOffer, null);
  g.questNotices = []; g.map.objects.push(relic("second", 13, 16, "moonbeamShrine")); t = run(g, 6000, t);
  assert.ok(!g.questNotices.some((q) => q.title === RELIC_HUNTER.text.another), "2026-12-21: no banner for another relic"); assert.match(g.message, /^Another relic stirs nearby: second\. Your hunt stays on first\.$/, "one quiet line");
  assert.equal(g.relicOffer?.another, true); assert.equal(g.relicOffer?.button, RELIC_HUNTER.text.switchTo);
  assert.equal(sp.lock.object, "first", "the hunt goes on by default"); assert.equal(g.relicHunt.target.o.id, "first", "it still leads to the first (the second is nearer)");
  assert.equal(g.huntRelic().ok, true, "the player may switch"); assert.equal(sp.lock.object, "second"); t = run(g, 1000, t); assert.equal(g.relicHunt.target.o.id, "second");
});

test("re-validation: a hunted relic found ends the hunt with experience; gone, or its area left, the hunt is let go", () => {
  const { g, sp, save } = world(); g.questNotices = []; const o = relic("star", 18, 16); g.map.objects.push(o); let t = run(g, 1200); g.huntRelic();
  const xp = sp.xp; Object.assign(o, { state: "opened", actions: [] }); t = run(g, 1200, t);
  assert.equal(sp.lock, null); assert.equal(sp.xp, xp + RELIC_HUNTER.xp.relic, "a relic found while it is out"); assert.ok(g.questNotices.some((q) => q.title === RELIC_HUNTER.text.found));
  assert.equal(g.relicHunt.mode, "perch", "nothing left: back on her shoulder"); assert.equal(sp.perched, true);
  const far = relic("far", 22, 20, "chest"); g.map.objects.push(far, relic("rel", 21, 16)); t = run(g, 6000, t); g.huntRelic(); assert.ok(sp.lock);
  g.map.objects = g.map.objects.filter((q) => q.id !== sp.lock.object); const before = sp.xp; t = run(g, 1200, t);
  assert.equal(sp.lock, null, "removed far from her: gone, not found"); assert.equal(sp.xp, before, "no experience for what she did not find");
  sp.lock = { id: "elsewhere|x", src: "object", area: "dungeon:somewhere", object: "x", name: "x", cls: "relic" };
  assert.equal(revalidateLock(save, "overworld", g.areaStateId()), true); assert.equal(sp.lock, null, "an object's hunt ends when its area is left");
  save.skyHammer = { v: 1, finds: [{ t: 0, i: 0, rx: 3, ry: 0, state: "waiting" }] };
  sp.lock = { id: "find:skyHammer:0", src: "find", field: "skyHammer", t: 0, rx: 3, ry: 0, name: "a fallen star", cls: "relic" };
  assert.equal(revalidateLock(save, "dungeon", "dungeon:x"), false, "a world find's hunt waits through a dungeon");
  save.skyHammer.finds[0].rx = 4; assert.equal(revalidateLock(save, "overworld", g.areaStateId()), true, "its find moved on: let go");
});

test("levelling by use: experience per find, level by table, range and precision grow", () => {
  const save: any = freshSave(); save.seed = "RELIC-XP"; const sp = save.relicHunt.spider; sp.owned = true; sp.out = true;
  assert.equal(hunterGain(save, "relic"), 0); assert.equal(sp.xp, RELIC_HUNTER.xp.relic); assert.equal(sp.finds, 1);
  let up = 0; while (!up) up = hunterGain(save, "relic"); assert.equal(up, 2); assert.equal(hunterLevel(sp.xp), 2);
  sp.out = false; const xp = sp.xp; hunterGain(save, "relic"); assert.ok(sp.xp > xp, "never put away (Tim, 2026-12-11: not an item): an old out: false is ignored");
  assert.equal(migrateSave(JSON.parse(JSON.stringify(save))).relicHunt.spider.out, true, "and migrated out");
  sp.out = true; for (let i = 0; i < 500; i++) hunterGain(save, "treasure"); assert.equal(sp.level, RELIC_HUNTER.levels.length, "it tops out");
  assert.equal(relicBand(30, 32, 2), 0); assert.equal(relicBand(1, 32, 4), 3); assert.equal(relicBand(20, 32, 4), 1);
  // the same relic, 20 tiles off: told only at the top level (out of level 1's range), with a finer side; led to at both (2026-12-21)
  const lo = world(1, "RELIC-RANGE"), hi = world(RELIC_HUNTER.levels.length, "RELIC-RANGE");
  for (const w of [lo, hi]) { w.g.questNotices = []; w.g.map.objects.push(relic("star", 16 + 14, 16 - 14)); run(w.g, 1200); }
  assert.equal(lo.g.relicHunt.target?.name, "star"); assert.ok(!lo.g.questNotices.some((q) => q.title === RELIC_HUNTER.text.inRange), "level 1: not told");
  assert.equal(hi.g.relicHunt.target?.name, "star"); assert.ok(hi.g.questNotices.some((q) => q.title === RELIC_HUNTER.text.inRange)); assert.equal(hi.g.relicHunt.side.side, "ahead-right");
});

test("it senses in dungeons and Pentagons: reliquaries and Pentagon relics; never disturbed earth, chests or wall glints (2026-12-21)", () => {
  const save: any = freshSave(); save.seed = "RELIC-UNDER"; const sp = save.relicHunt.spider; Object.assign(sp, { owned: true, out: true, xp: 0, level: 1 });
  const map: any = { width: 24, height: 24, tiles: [], objects: [
    { id: "pr", kind: "pentRelic", name: "A relic of the Fivefold Court", x: 6, y: 5, state: "waiting", actions: ["read"] },
    { id: "rq", kind: "reliquary", name: "Reliquary", x: 9, y: 9, state: "closed", actions: ["open"] },
    { id: "ds", kind: "digSpot", name: "Disturbed earth", x: 3, y: 8, state: "buried", actions: ["dig"] },
    { id: "ch", kind: "chest", name: "Chest", x: 4, y: 3, state: "closed", actions: ["open"] },
    { id: "used", kind: "chest", name: "Opened chest", x: 5, y: 5, state: "opened", actions: [] },
    { id: "tree", kind: "tree", x: 5, y: 6 },
  ], wallGlints: [{ x: 1, y: 5 }] };
  const S: any = relicHunterState(), r = senseRelic(S, save, map, "dungeon", "dungeon:pent", 0, 0, 5, 5, 0, 1, 24);
  const kinds = S.pool.slice(0, S.n).map((e) => e.src === "glint" ? "glint" : e.o.kind); assert.deepEqual(kinds, ["reliquary", "pentRelic"], "relics, then unique sites; minor loot is never taken in");
  assert.equal(S.target.o.kind, "pentRelic", "the nearest significant relic of the area"); assert.deepEqual(r.entered.map((e) => e.o.kind), ["pentRelic"], "its target is told");
  map.wallGlints = []; const r2 = senseRelic(S, save, map, "dungeon", "dungeon:pent", 0, 0, 2, 5, 0, 1, 24); assert.deepEqual(r2.found.map((e) => e.src), [], "a glint dug beside her is not a relic");
  map.objects[0].state = "read"; map.objects[0].actions = []; const r3 = senseRelic(S, save, map, "dungeon", "dungeon:pent", 0, 0, 6, 6, 0, 1, 24); assert.deepEqual(r3.found.map((e) => e.cls), ["unique"]);
  // across sections in the open world, from level 2 (2026-12-23: at its exact spot from level 5, RELIC_GUIDE; below, a heading: tests/spider-levels.test.ts)
  save.skyHammer = { v: 1, finds: [{ t: 0, i: 0, rx: 1, ry: 0, x: 10, y: 12, state: "waiting" }] }; sp.xp = RELIC_HUNTER.levels[5].xp; sp.level = 6;
  const O: any = relicHunterState(), ro = senseRelic(O, save, { width: 32, objects: [] }, "overworld", "overworld:0:0", 0, 0, 20, 12, 1, 0, 32);
  assert.equal(O.target?.src, "find"); assert.equal(O.target.x, 42); assert.equal(O.side.side, "ahead"); assert.equal(ro.entered.length, 1);
});

test("save and exact resume keep the hunt's lock, the perch, the level and the counts", () => {
  const { g, save, sp } = world(3, "RELIC-RESUME"); g.map.objects.push(relic("star", 22, 14)); let t = run(g, 1200); g.huntRelic();
  t = run(g, 500, t); assert.equal(sp.perched, false); const lock = JSON.parse(JSON.stringify(sp.lock));
  g.exportSnapshot?.(t); const copy = deserializeSave(serializeSave(g.save)); assert.deepEqual(copy.relicHunt, JSON.parse(JSON.stringify(save.relicHunt)), "the record round-trips");
  const loaded: any = new Game(copy, t); loaded.map = g.map; Object.assign(loaded.player, { x: g.player.x, y: g.player.y, lastMoveVector: { ...g.player.lastMoveVector } }); loaded.relicHunt = null;
  assert.deepEqual(loaded.save.relicHunt.spider.lock, lock); assert.equal(loaded.save.relicHunt.spider.perched, false); assert.equal(loaded.save.relicHunt.spider.level, 3);
  for (let i = 0; i < 30; i++) { t += 50; g.update(.05, idle, t); loaded.update(.05, idle, t); }
  assert.equal(loaded.relicHunt.mode, g.relicHunt.mode); assert.equal(loaded.relicHunt.side.side, g.relicHunt.side.side); assert.equal(loaded.relicHunt.target.o.id, "star");
  assert.ok(Math.hypot(loaded.relicHunt.x - g.relicHunt.x, loaded.relicHunt.y - g.relicHunt.y) < .05, "the same place beside her");
  const m = migrateSave(JSON.parse(JSON.stringify(loaded.save))); assert.deepEqual(m.relicHunt, loaded.save.relicHunt, "migration keeps it as it is");
});

test("migration is additive at schema 14: an old journey keeps unknown fields and starts its counts where it stands", () => {
  const old: any = JSON.parse(JSON.stringify(freshSave())); old.seed = "RELIC-OLD"; delete old.relicHunt;
  old.explored = {}; for (let i = 0; i < 300; i++) old.explored[`${i},0`] = true;
  old.skyHammer = { v: 1, finds: [{ t: 0, i: 0, rx: 2, ry: 2, state: "opened" }, { t: 1, i: 0, rx: 8, ry: 0, state: "waiting" }] };
  const m: any = migrateSave(old); assert.equal(m.version, 14);
  assert.deepEqual(m.relicHunt.drought, { hw: 1, mark: 300 }); assert.equal(m.relicHunt.leads.at, 300, "no lead on its first load");
  assert.equal(relicLeadDue(m, 0, 0, 0), null); assert.equal(relicFoundCount(m), 1); assert.equal(m.relicHunt.spider.owned, false);
  assert.equal(relicFindsTick(m), "joined", "a journey that had already found one gets the spider on its next section");
  const odd: any = JSON.parse(JSON.stringify(m)); odd.relicHunt.future = { a: 1 }; odd.relicHunt.spider.extra = 7; odd.relicHunt.spider.lock = { id: 5 }; odd.relicHunt.spider.xp = -4;
  const n: any = migrateSave(odd); assert.deepEqual(n.relicHunt.future, { a: 1 }); assert.equal(n.relicHunt.spider.extra, 7); assert.equal(n.relicHunt.spider.lock, null); assert.equal(n.relicHunt.spider.xp, 0); assert.equal(n.relicHunt.spider.level, 1);
  const f: any = freshSave(); assert.deepEqual(f.relicHunt.spider, { owned: false, out: true, xp: 0, level: 1, finds: 0, perched: true, lock: null });
});

test("the Proving Ground lab tries it on scratch ground, with no production storage", () => {
  const ids = scenariosForLab("test-tile").map((q) => q.id).filter((id) => !id.startsWith("crown-") && !id.startsWith("blood-bus")); assert.deepEqual(ids, ["standard", "relic-hunter", "relic-hunter-max", "relic-hunter-dungeon"]); // the Crown's creatures share the tile (tests/crown-creatures.test.ts)
  assert.equal(LABORATORIES.length, 25, "a lab entry under the Standard Test Tile, not a new laboratory");
  for (const id of ids.slice(1)) {
    const f: any = createLabFixture({ lab: "test-tile", scenario: id, now: 1000 }); assert.equal(f.production, true); assert.ok(f.relicHunter.laid.length >= 2);
    run(f.game, 1500); assert.equal(f.game.relicHunt.mode, "lead", id); assert.ok(f.game.relicHunt.target);
    if (id === "relic-hunter-max") assert.equal(f.save.relicHunt.spider.lock?.src, "object");
    if (id === "relic-hunter-dungeon") assert.equal(f.game.area, "dungeon");
  }
  assert.equal(createLabFixture({ lab: "test-tile", scenario: "", now: 1000 }).scenario, "standard", "the plain tile is unchanged");
  for (const m of ["relic-hunter", "relic-hunter-run", "relic-hunter-render"]) {
    const src = readFileSync(new URL(`../src/${m}.ts`, import.meta.url), "utf8");
    assert.ok(!/persistence|localStorage|indexedDB|caches\./.test(src.replace(/\/\/.*$/gm, "")), `${m} opens no storage`);
    assert.ok(readFileSync(new URL("../scripts/build.mjs", import.meta.url), "utf8").includes(`'${m}'`), `${m} is built`);
    for (const sw of ["../sw.js", "../proving-ground/sw.js"]) assert.ok(readFileSync(new URL(sw, import.meta.url), "utf8").includes(`/src/${m}.js?v=`), `${m} is precached by ${sw}`);
  }
});

test("bounds: a look runs on a timer over a capped candidate list, never every frame", () => {
  const { g } = world(); for (let i = 0; i < 200; i++) g.map.objects.push(relic(`r${i}`, 2 + (i % 28), 2 + Math.floor(i / 28)));
  let looks = 0; const S: any = (g.relicHunt = null, g.relicHunt);
  run(g, 50); const st: any = g.relicHunt; const orig = st.pool.length; assert.equal(orig, RELIC_HUNTER.cap + 2);
  let timer = st.timer; for (let i = 0; i < 40; i++) { g.update(.05, idle, 2000 + i * 50); if (g.relicHunt.timer > timer) looks++; timer = g.relicHunt.timer; }
  assert.ok(looks <= Math.ceil(2 / RELIC_HUNTER.every) + 1, `${looks} looks in 2 s`); assert.ok(g.relicHunt.n <= RELIC_HUNTER.cap); assert.equal(g.relicHunt.pool.length, orig, "the pool never grows");
  void S;
});

test("the hook: a later find (a treasure annex's shrine) registers its kind and its record once", () => {
  assert.equal(relicClass("annexShrineTest"), null);
  registerRelicSource({ kind: "annexShrineTest", cls: "relic", field: "annexTest", site: "a changed shrine" }); registerRelicSource({ kind: "annexShrineTest", cls: "treasure", field: "annexTest" });
  assert.equal(relicClass("annexShrineTest"), "relic", "the first registration stands");
  const save: any = freshSave(); save.seed = "RELIC-HOOK"; save.annexTest = { find: { rx: 2, ry: 1, state: "waiting" } }; for (let i = 0; i < RELIC_LEADS.drought; i++) save.explored[`${500 + i},0`] = true;
  const lead = relicLeadDue(save, 0, 0, 0); assert.equal(lead.field, "annexTest"); assert.match(lead.text, /a changed shrine/); assert.equal(relicLeadLive(save, lead), true);
  const S: any = relicHunterState(); senseRelic(S, save, { width: 32, objects: [{ id: "a", kind: "annexShrineTest", x: 3, y: 3, state: "closed", actions: ["open"] }] }, "dungeon", "dungeon:annex", 0, 0, 4, 4, 0, 1, 32);
  assert.equal(S.target?.o?.kind, "annexShrineTest");
});
