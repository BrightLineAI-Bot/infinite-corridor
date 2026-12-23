// Phase 2 of re-homing (Tim, 2026-12-21: "use the treasure annexes... we made them for a reason"): a re-homed relic may be kept as
// the prize of a treasure annex in a crossing nobody has entered, forced on that crossing's first generation; the spider leads to
// the crossing's door, then the annex's threshold (or eye wall), its lamps in order, and the relic on the dais.
// relic-hunter.ts RELIC_LEADS.rehome.annexShare / annexStep, region-leads.ts homeCrossing, game.ts generatePinnedDungeon,
// treasure-annex.ts applyTreasureAnnex / claimTreasureAnnex.
import test from "node:test";
import assert from "node:assert/strict";
import { Game, generatePinnedDungeon } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_LEADS, findRecord, annexHome, annexStep, setFocus, crossingUntouched } from "../src/relic-hunter.ts";
import { regionRecord, rehomeFind, rehomePass, homeCrossing } from "../src/region-leads.ts";
import { relicRuntime, relicPickList } from "../src/relic-hunter-run.ts";
import { treasureAnnexAct, claimTreasureAnnex, annexSite } from "../src/treasure-annex.ts";
import { hashSeed } from "../src/random.ts";

const H = RELIC_LEADS.rehome, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const run = (g, ms, t) => { for (let i = 0; i < ms / 50; i++) { t += 50; g.enemies = []; g.update(.05, idle, t); } return t; };
// A Wayfarer at section 200 whose Driver's post is re-homed into a crossing (the first move the annex share picks), at that crossing's door.
function annexed(seed) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; save.relicHunt.spider.owned = true; save.level = 30; Object.assign(save.relicHunt.spider, { xp: 900, level: 6 }); // (2026-12-23) fully grown: the exact route (relic-hunter.ts RELIC_GUIDE; the levels below: tests/spider-levels.test.ts)
  regionRecord(save).welcome = "done";
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  let n = 0; while (!(hashSeed(`${seed}:${H.key}:annex:driversWhip:${n}`) % 1000 < H.annexShare * 1000)) n++;
  save.relicHunt.rehome.n = n; assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved);
  const q = findRecord(save, "driversWhip", -1); assert.ok(annexHome(q), "kept in a crossing");
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); const door = g.map.objects.find((o) => o.id === q.home.door); assert.ok(door, "its door stands in the section");
  return { g, save, q, door };
}
function enter(g, save, q, door) {
  Object.assign(g.player, { x: door.x, y: door.y + 1 }); save.session.activeDungeonId = q.home.in; save.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: door.x, y: door.y + 1 };
  g.loadArea("dungeon", false); return g.map.treasureAnnex;
}

test("the data: an annex share, and only crossings nobody has entered", () => {
  assert.ok(H.annexShare > .2 && H.annexShare < .5);
  const s: any = freshSave(); s.consequences.dungeons["dungeon:X:g1:1:1:d"] = { discovered: true, visits: 0 }; assert.ok(crossingUntouched(s, "dungeon:X:g1:1:1:d"), "seen from outside only");
  s.consequences.dungeons["dungeon:X:g1:1:1:d"].visits = 1; assert.equal(crossingUntouched(s, "dungeon:X:g1:1:1:d"), false);
  s.consequences.dungeons["dungeon:X:g1:2:2:d"] = { generatorVersion: 5 }; assert.equal(crossingUntouched(s, "dungeon:X:g1:2:2:d"), false);
});

test("the forced annex keeps the record's own find on its dais, given once; the altar gives nothing besides", () => {
  const { g, save, q, door } = annexed("CEDAR-333"), plan = enter(g, save, q, door);
  assert.ok(plan, "an annex was planned"); assert.equal(plan.id, q.home.in); assert.deepEqual(g.map.annexRelic, { v: 1, field: "driversWhip" });
  const h = save.consequences.dungeons[q.home.in]; assert.equal(h.treasureAnnex, 1); assert.deepEqual(h.annexRelic, { v: 1, field: "driversWhip" }); assert.equal(h.turningAnnex, 0);
  assert.deepEqual([q.x, q.y], [plan.altar.x, plan.altar.y], "the record's tile is the dais: laid, never moved again");
  assert.equal(rehomeFind(save, "driversWhip", -1, 500, 500), null);
  const site = annexSite(save, plan.id); site.stage = "open"; g.loadArea("dungeon", false);
  const posts = g.map.objects.filter((o) => o.kind === "driversPost"); assert.equal(posts.length, 1, "the post on the dais");
  assert.ok(!g.map.objects.some((o) => o.kind === "annexAltar"), "no altar prize beside it");
  assert.equal(claimTreasureAnnex(g, plan, site, () => true).ok, false, "the altar's own treasure is never paid");
  Object.assign(g.player, { x: posts[0].x, y: posts[0].y + .6 }); const r1 = g.interact(null, posts[0].id); assert.ok(r1?.ok && r1.first, r1?.message);
  assert.equal(findRecord(save, "driversWhip", -1).state, "opened"); assert.equal(save.driversWhip.unlocked, true);
  const r2 = g.interact(null, posts[0].id); assert.ok(!r2?.first, "once");
  g.rx = q.home.from.rx; g.ry = q.home.from.ry; save.session.activeDungeonId = null; g.loadArea("overworld"); assert.equal(g.map.objects.filter((o) => o.kind === "driversPost").length, 0, "nothing at its first place");
});

test("determinism: the same move after a reload; exact resume inside the annex keeps its plan, its lamps and the relic", () => {
  const a = annexed("CEDAR-333"), b = annexed("CEDAR-333"); assert.deepEqual(b.q.home, a.q.home);
  const plan = enter(a.g, a.save, a.q, a.door); const site = annexSite(a.save, plan.id); site.stage = plan.type === "lamps" ? "woken" : "open"; site.lit = plan.type === "lamps" ? [plan.lamps.find((l) => l.order === 1).id] : [];
  a.g.loadArea("dungeon", false);
  const copy: any = deserializeSave(serializeSave(a.save)); const back: any = new Game(copy, 0); back.paused = false; copy.session.paused = false; back.rx = a.g.rx; back.ry = a.g.ry; back.loadArea("dungeon", false);
  const p2 = back.map.treasureAnnex; assert.equal(JSON.stringify(p2), JSON.stringify(plan), "the same plan");
  assert.deepEqual(back.map.annexRelic, a.g.map.annexRelic); assert.deepEqual(findRecord(copy, "driversWhip", -1), findRecord(a.save, "driversWhip", -1));
  const lamps = (m) => m.objects.filter((o) => o.kind === "annexLamp").map((o) => [o.id, o.state]).sort();
  assert.deepEqual(lamps(back.map), lamps(a.g.map)); assert.equal(back.save.treasureAnnexes.sites[plan.id].stage, site.stage);
});

test("a crossing already entered is never changed: it is passed over, and a relic meant for one passes on", () => {
  const { save, q } = annexed("CEDAR-333"), id = q.home.in, home = { ...q.home };
  // the same choice again, with that crossing entered first: another crossing (or open ground) is taken
  const copy: any = JSON.parse(JSON.stringify(save)); const c = findRecord(copy, "driversWhip", -1); c.rx = home.from.rx; c.ry = home.from.ry; delete c.home; copy.relicHunt.rehome.n = home.n;
  copy.consequences.dungeons[id] = { discovered: true, visits: 2, generatorVersion: 5, treasureAnnex: 0 }; const before = JSON.stringify(copy.consequences.dungeons[id]);
  rehomeFind(copy, "driversWhip", -1, 200, 0); assert.notEqual(annexHome(findRecord(copy, "driversWhip", -1)), id); assert.equal(JSON.stringify(copy.consequences.dungeons[id]), before, "its history untouched");
  // generated already: generation pins nothing new for it
  const s2: any = JSON.parse(JSON.stringify(save)); s2.consequences.dungeons[id] = { generatorVersion: 5, treasureAnnex: 0, turningAnnex: 0 }; const map = generatePinnedDungeon(s2, id);
  assert.equal(s2.consequences.dungeons[id].annexRelic, undefined); assert.equal(map.annexRelic, undefined);
});

test("the fallback: a crossing that cannot hold an annex passes the relic on round the same place", () => {
  const { save, q } = annexed("CEDAR-333"), id = q.home.in;
  generatePinnedDungeon(save, id, { levelId: "a-level" }); // no annex is planned on a level of a crossing
  const r = findRecord(save, "driversWhip", -1); assert.notEqual(annexHome(r), id, "passed on"); assert.ok(!Number.isFinite(r.x)); assert.equal(save.consequences.dungeons[id].annexRelic, undefined);
  assert.ok(Math.max(Math.abs(r.rx - 200), Math.abs(r.ry)) <= H.bands[1].max, "still round her");
  // and with no crossing left round the place, to open ground
  const f: any = { rx: 0, ry: 0, state: "waiting", home: { v: 1, ox: 200, oy: 0, b: 0, i: 1e6, in: "dungeon:none", door: "none", n: 0, from: { rx: 1, ry: 1 } } };
  assert.ok(rehomePass(save, f, "driversWhip", -1)); assert.equal(f.home.in, undefined); assert.ok(Math.max(Math.abs(f.rx - 200), Math.abs(f.ry)) <= H.bands[0].max);
  assert.equal(homeCrossing(save, "driversWhip", -1, 200, 0, 0, 1e6), null);
});

test("the spider's route: the crossing's door, the annex's threshold (or eye wall), its lamps in order, then the relic on the dais", () => {
  const { g, save, q, door } = annexed("CEDAR-333"); setFocus(save, { id: "find:driversWhip:-1", src: "find", field: "driversWhip", rx: q.rx, ry: q.ry, name: "a driver's post", cls: "relic", by: "pick" });
  assert.ok(relicPickList(g).rows.find((r) => r.field === "driversWhip").name.includes("in a dungeon"), "the picker says where it lies"); // (2026-12-22) "within a crossing" before: Tim's words
  let t = run(g, 1200, 1000); const S = relicRuntime(g); assert.deepEqual([S.target.x, S.target.y], [door.x, door.y], "the door"); assert.equal(S.mode, "lead");
  const plan = enter(g, save, q, door); t = run(g, 1200, t);
  const first = plan.entry === "eye" ? plan.door : plan.threshold; assert.deepEqual([S.target.x, S.target.y], [first.x, first.y], "the threshold (or the eye wall)");
  const site = annexSite(save, plan.id); site.stage = plan.type === "lamps" ? "woken" : "open"; site.lit = []; g.loadArea("dungeon", false); t = run(g, 1200, t);
  if (plan.type === "lamps") for (const lamp of [...plan.lamps].sort((a, b) => a.order - b.order)) {
    assert.deepEqual([S.target.x, S.target.y], [lamp.x, lamp.y], `lamp ${lamp.order}`);
    const o = g.map.objects.find((p) => p.id === lamp.id); treasureAnnexAct(g, o, "light"); t = run(g, 1200, t);
  }
  assert.equal(annexSite(save, plan.id).stage, "open");
  assert.deepEqual([S.target.x, S.target.y], [plan.altar.x, plan.altar.y], "the relic on the dais");
  const post = g.map.objects.find((o) => o.kind === "driversPost"); Object.assign(g.player, { x: post.x, y: post.y + .6 }); assert.ok(g.interact(null, post.id)?.first); t = run(g, 1200, t);
  assert.equal(save.relicHunt.spider.focus?.id === "find:driversWhip:-1", false, "taken: the hunt is over");
  assert.ok(annexStep(save, g.map, { home: { in: "other" } }) === null, "another crossing's annex is not its route");
});
