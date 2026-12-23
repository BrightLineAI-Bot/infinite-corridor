// The Relic Hunter's guidance grows more precise with its level (Tim, 2026-12-23: "When you first get the relic spider, it should
// just point you in the direction: the heading, and the range or distance. As you level it up, it gives you a location on the map:
// a range, larger at first, then smaller. Before full max level, it tells you when you're in the section that has the dungeon...
// As you level up, it directs you to the dungeon. Before max level, once you're in the dungeon it tells you which floor and the
// general direction, or marks a larger area on the map... When you fully level it up, it takes you directly to the exact spot.")
// relic-hunter.ts RELIC_GUIDE, guideArea, guideZone, guideRoom, guideWords, senseRelic (headTarget, guideHide); relic-hunter-run.ts
// look (a heading only, guideLine), relicPinSync, relicPickList; leads.ts rumourZone, rumourLeads.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_HUNTER, RELIC_LEADS, RELIC_GUIDE, findRecord, annexHome, guideOf, guideArea, guideZone, guideRoom, guideWay, hunterLevel } from "../src/relic-hunter.ts";
import { regionRecord, rehomeFind } from "../src/region-leads.ts";
import { relicRuntime, relicPickList, pickRelicHunt, relicExplore } from "../src/relic-hunter-run.ts";
import { liveRumours, rumourZone, rumourLeads } from "../src/leads.ts";
import { zoneSections } from "../src/atlas-view.ts";
import { annexSite } from "../src/treasure-annex.ts";
import { hashSeed } from "../src/random.ts";

const H = RELIC_LEADS.rehome, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const W = RELIC_GUIDE.words;
function run(g, ms, t) { const end = t + ms; while (t < end) { t += 50; g.enemies = []; g.update(.05, idle, t); } return t; }
const xpOf = (level) => RELIC_HUNTER.levels[level - 1].xp;
// A Wayfarer far out, the spider at `level`, the Driver's post re-homed into a crossing's treasure annex (a synthetic relic in a
// dungeon), picked in Relic hunts with nothing on the compass.
function annexed(seed, level) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; Object.assign(save.relicHunt.spider, { owned: true, xp: xpOf(level), level }); save.level = 30; regionRecord(save).welcome = "done";
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  let n = 0; while (!(hashSeed(`${seed}:${H.key}:annex:driversWhip:${n}`) % 1000 < H.annexShare * 1000)) n++;
  save.relicHunt.rehome.n = n; save.relicHunt.rehome.charges = 3; assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved); const q = findRecord(save, "driversWhip", -1); assert.ok(annexHome(q), "kept in a dungeon");
  const row = relicPickList(g, 1e4).rows.find((r) => r.field === "driversWhip"); const res = pickRelicHunt(g, row.id); assert.ok(res.ok, res.message);
  return { g, save, q, row, res };
}
const goTo = (g, rx, ry, t) => { g.rx = rx; g.ry = ry; g.loadArea("overworld"); return run(g, 1200, t); };
function enter(g, save, q, t) {
  const door = g.map.objects.find((o) => o.id === q.home.door); assert.ok(door, "the crossing's door");
  Object.assign(g.player, { x: door.x, y: door.y + 1 }); save.session.activeDungeonId = q.home.in; save.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: door.x, y: door.y + 1 };
  g.loadArea("dungeon", false); return run(g, 1200, t);
}
const snapped = (dx, dy, dirs) => { const s = (2 * Math.PI) / dirs, a = Math.atan2(dy, dx) / s; return Math.abs(a - Math.round(a)) < 1e-6; };

test("the data: six rows, one a level, from a heading to the exact spot; the marks shrink; each level-up says what it can do now", () => {
  const L = RELIC_GUIDE.levels; assert.equal(L.length, RELIC_HUNTER.levels.length); assert.ok(Object.isFrozen(RELIC_GUIDE) && Object.isFrozen(L));
  assert.deepEqual(L.map((q) => q.lead), ["heading", "heading", "heading", "section", "door", "door"]);
  assert.deepEqual(L.map((q) => q.inside), ["none", "none", "none", "none", "area", "exact"]);
  assert.deepEqual(L.map((q) => q.map), [false, true, true, true, true, true], "level 1 marks nothing on the map");
  assert.deepEqual(L.slice(0, 3).map((q) => q.dirs), [4, 8, 16]);
  for (let i = 1; i < L.length; i++) assert.ok(L[i].area <= L[i - 1].area, `level ${i + 1}'s mark is no wider than level ${i}'s`);
  const ups = new Set(); for (let n = 1; n <= 6; n++) { const s = RELIC_HUNTER.text.level(n); assert.ok(s.includes(`level ${n}`) && s.includes(guideOf(n).up), s); ups.add(guideOf(n).up); assert.ok(guideOf(n).can); }
  assert.equal(ups.size, 6, "every level tells something new"); assert.match(RELIC_HUNTER.text.level(4), /section/); assert.match(RELIC_HUNTER.text.level(5), /door/); assert.match(RELIC_HUNTER.text.level(6), /exact/);
});

test("map areas: seeded, the same every time, shrinking with level, the relic always inside; the dungeon's stretch holds the dais", () => {
  const save: any = { seed: "GUIDE-AREAS", relicHunt: { spider: { owned: true, level: 1 } } };
  for (let i = 0; i < 300; i++) {
    const id = `find:test:${i}`, qrx = (i * 37) % 91 - 45, qry = (i * 53) % 77 - 38; let wider = Infinity;
    for (let lv = 1; lv <= 6; lv++) {
      const G = guideOf(lv), a = guideArea(save, id, qrx, qry, G), b = guideArea(save, id, qrx, qry, G), off = Math.hypot(a.rx - qrx, a.ry - qry);
      assert.deepEqual(a, b, "deterministic"); assert.ok(off <= a.r * RELIC_GUIDE.off + 1e-9 && off < a.r || (off === 0 && a.r === .5), `inside its area (${off} of ${a.r})`); assert.ok(a.r <= wider); wider = a.r;
      save.relicHunt.spider.level = lv; const z = guideZone(save, id, qrx, qry);
      if (!G.map) assert.equal(z, null); else assert.ok(zoneSections(z).some((s) => s.rx === qrx && s.ry === qry), `level ${lv}: the relic's section is in the Atlas zone`);
      if (G.room) { const R = guideRoom(save, id, 20, 14, 48, 40, G), R2 = guideRoom(save, id, 20, 14, 48, 40, G); assert.deepEqual(R, R2); assert.ok(Math.hypot(R.x - 20, R.y - 14) < R.r, "the dais inside the marked stretch"); }
    }
  }
  // offsets are spread, not always the middle
  save.relicHunt.spider.level = 2; let moved = 0; for (let i = 0; i < 100; i++) { const z = guideZone(save, `find:spread:${i}`, 0, 0); if (z.rx || z.ry) moved++; } assert.ok(moved >= 60, `the relic is off the middle most of the time (${moved} of 100)`);
  assert.equal(guideWay(4, 1, -3), "north"); assert.equal(guideWay(16, 2, -1), "east-north-east"); assert.equal(guideWay(8, 1, 1), "south-east");
});

test("levels 1 to 3: a heading only, snapped to 4, 8, 16 ways, with level words; a mark only from level 2; the same after a reload", () => {
  for (const lv of [1, 2, 3]) {
    const { g, save, q, res } = annexed("GUIDE-HEAD", lv), G = guideOf(lv);
    const far = { rx: q.rx + 14, ry: q.ry - 3 }; let t = goTo(g, far.rx, far.ry, 1000); const S = relicRuntime(g), p = g.player;
    assert.equal(S.target?.id, "find:driversWhip:-1", `level ${lv}: on the relic`); assert.equal(S.headOnly, true, "a heading, not a walked way"); assert.equal(S.wayOk, false);
    assert.ok(snapped(S.tx - p.x, S.ty - p.y, G.dirs), `level ${lv}: snapped to ${G.dirs} ways`);
    const a = guideArea(save, "find:driversWhip:-1", q.rx, q.ry, G), want = Math.atan2(a.ry - far.ry, a.rx - far.rx), got = Math.atan2(S.ty - p.y, S.tx - p.x);
    assert.ok(Math.abs(Math.atan2(Math.sin(want - got), Math.cos(want - got))) <= Math.PI / G.dirs + .05, "toward its area's middle");
    if (lv < 3) assert.match(res.message, /(north|south|east|west)[a-z-]*, (near|a few sections off|far off)/, `level ${lv}: a rough distance (${res.message})`); else assert.match(res.message, /about \d+ sections? off/);
    assert.doesNotMatch(res.message, /step 1/, "no dungeon step told below the door");
    const lead = liveRumours(save).find((r) => r.cause === "pick"), z = rumourZone(save, lead), row = rumourLeads(save).find((r) => r.id === lead.id);
    if (lv === 1) { assert.equal(z, null, "no mark of its own"); assert.equal(row.at, undefined, "no place to pin from the Journal"); assert.equal(save.guidance.pin.zone.r, G.area, "a hunt she chose: the compass takes the spider's own wide area, never the section"); }
    else { assert.equal(z.r, G.area); assert.equal(save.guidance.pin.zone.r, G.area, "the compass pin carries the level's mark"); }
    const pick = relicPickList(g, 1e4).rows.find((r) => r.field === "driversWhip"); assert.ok(!pick.step, "the picker shows no dungeon step"); assert.match(pick.where, lv < 3 ? /, (near|a few sections off|far off)$/ : /about \d+ sections? off$/);
    const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.questNotices = []; back.rx = far.rx; back.ry = far.ry; back.loadArea("overworld"); run(back, 1200, 1000);
    const B = relicRuntime(back); assert.equal(B.target?.id, S.target.id); assert.equal(B.headOnly, true); assert.ok(Math.abs(Math.atan2(B.ty - back.player.y, B.tx - back.player.x) - Math.atan2(S.ty - p.y, S.tx - p.x)) < 1e-9, "the same heading after a reload");
    if (z) assert.deepEqual(rumourZone(back.save, liveRumours(back.save).find((r) => r.cause === "pick")), z, "the same mark after a reload");
    // inside its area: it says so and leads no further, and the hunt holds
    t = goTo(g, a.rx, a.ry, t); assert.equal(S.target, null, `level ${lv}: no pointer inside the area`); assert.equal(save.relicHunt.spider.focus.id, "find:driversWhip:-1", "the hunt holds");
    assert.equal(g.message, W.area(Math.round(a.r)));
  }
});

test("level 4: 'the relic is in this section: find the dungeon', without leading to the door; a heading toward the section from outside", () => {
  const { g, save, q } = annexed("GUIDE-SECTION", 4); let t = goTo(g, q.rx + 9, q.ry, 1000); const S = relicRuntime(g), p = g.player;
  assert.equal(S.headOnly, true); assert.ok(snapped(S.tx - p.x, S.ty - p.y, 16)); assert.ok(Math.cos(Math.atan2(S.ty - p.y, S.tx - p.x) - Math.PI) > .9, "west, toward its section");
  assert.equal(save.guidance.pin.zone.r, 1.5, "a mark round the section");
  t = goTo(g, q.rx, q.ry, t); const door = g.map.objects.find((o) => o.id === q.home.door); assert.ok(door);
  assert.equal(S.target, null, "no target: it does not lead to the door"); assert.equal(g.message, W.section); assert.match(W.section, /in this section/);
  t = run(g, 3000, t); assert.equal(S.mode, "perch", "it climbs back to her shoulder"); assert.equal(save.relicHunt.spider.focus.id, "find:driversWhip:-1", "the hunt holds");
  // she finds the dungeon herself: inside, it says the relic is in this dungeon, and points nowhere
  t = enter(g, save, q, t); assert.equal(S.target, null); assert.equal(g.message, W.dungeon);
  const plan = g.map.treasureAnnex; assert.ok(plan); const dais = g.map.objects.find((o) => Math.abs(o.x - plan.altar.x) < 1 && Math.abs(o.y - plan.altar.y) < 1 && o.kind === "driversPost");
  if (dais) assert.ok(S.pool.slice(0, S.n).filter((e) => e.o === dais).every((e) => e.hide), "the relic's own object is not pointed at");
  const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.questNotices = []; back.loadArea("dungeon", false); run(back, 1200, 1000);
  assert.equal(relicRuntime(back).target, null, "after a reload, the same"); assert.equal(back.save.relicHunt.spider.focus.id, "find:driversWhip:-1");
});

test("level 5: it walks her to the door, then gives the floor and the way, and marks a stretch round the dais, never the route", () => {
  const { g, save, q } = annexed("CEDAR-333", 5); let t = goTo(g, q.rx, q.ry, 1000); const S = relicRuntime(g);
  const door = g.map.objects.find((o) => o.id === q.home.door); assert.deepEqual([S.target.x, S.target.y], [door.x, door.y], "the door"); assert.equal(S.headOnly, false, "a walked way");
  t = enter(g, save, q, t); const plan = g.map.treasureAnnex; assert.ok(plan, "the annex's floor");
  const M = S.roomMark; assert.ok(M?.on, "a stretch marked on the dungeon map"); assert.equal(M.r, guideOf(5).room); assert.ok(Math.hypot(M.x - plan.altar.x, M.y - plan.altar.y) < M.r, "the dais inside it");
  const R2 = guideRoom(save, "find:driversWhip:-1", plan.altar.x, plan.altar.y, g.map.width, Math.floor(g.map.tiles.length / g.map.width), guideOf(5)); assert.deepEqual([R2.x, R2.y], [M.x, M.y], "seeded");
  const p = g.player, inside = Math.hypot(M.x - p.x, M.y - p.y) <= M.r;
  if (!inside) { assert.equal(S.headOnly, true); assert.match(g.message, /on this floor, to the/); }
  const steps = [plan.threshold, plan.door, ...(plan.lamps || []), plan.altar].filter(Boolean);
  for (let k = 0; k < 4; k++) { // across the annex's stages it never points at a step of the route
    if (S.target) assert.ok(!steps.some((s) => s.x === S.target.x && s.y === S.target.y), "not a step of the route");
    assert.ok(!save.relicHunt.spider.focus.step, "no route step told");
    const site = annexSite(save, plan.id); site.stage = k === 0 ? "sealed" : k === 1 ? "woken" : "open"; site.lit = []; g.loadArea("dungeon", false); t = run(g, 1200, t);
  }
  Object.assign(g.player, { x: M.x, y: M.y }); t = run(g, 1200, t); assert.equal(S.target, null, "within the stretch: no pointer"); assert.equal(g.message, W.room);
  const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.questNotices = []; back.loadArea("dungeon", false); run(back, 1200, 1000);
  const B = relicRuntime(back).roomMark; assert.ok(B?.on); assert.deepEqual([B.x, B.y, B.r], [M.x, M.y, M.r], "the same stretch after a reload");
});

test("level 6: the exact route, as before (door, threshold or eye wall, then the dais), and no mark", () => {
  const { g, save, q } = annexed("GUIDE-EXACT", 6); let t = goTo(g, q.rx, q.ry, 1000); const S = relicRuntime(g), sp = save.relicHunt.spider;
  const door = g.map.objects.find((o) => o.id === q.home.door); assert.deepEqual([S.target.x, S.target.y], [door.x, door.y]); assert.equal(sp.focus.step, "in a dungeon, step 1");
  t = enter(g, save, q, t); const plan = g.map.treasureAnnex, first = plan.entry === "eye" ? plan.door : plan.threshold;
  assert.deepEqual([S.target.x, S.target.y], [first.x, first.y], "the threshold (or the eye wall)"); assert.match(sp.focus.step, /^in a dungeon, step 2 of \d+$/); assert.ok(!S.roomMark?.on, "no stretch marked");
  assert.equal(S.headOnly, false);
});

test("a level gained mid-hunt: its line says what it can do now, and the compass pin takes the new mark", () => {
  const { g, save, q } = annexed("GUIDE-UP", 4); goTo(g, q.rx + 9, q.ry, 1000); assert.equal(save.guidance.pin.zone.r, 1.5);
  save.relicHunt.spider.xp = xpOf(5) - 1; g.questNotices = []; relicExplore(g, "section");
  assert.equal(save.relicHunt.spider.level, 5); assert.equal(hunterLevel(save.relicHunt.spider.xp), 5);
  assert.ok(g.questNotices.some((n) => n.detail === RELIC_HUNTER.text.level(5)), "the level-up line"); assert.match(RELIC_HUNTER.text.level(5), /door/);
  assert.equal(save.guidance.pin.zone.r, .5, "the pin's mark narrows to the section");
  // Tim's journey: level 4 at 511 experience
  assert.equal(hunterLevel(511), 4);
});
