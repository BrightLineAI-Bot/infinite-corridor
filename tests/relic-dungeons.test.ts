// Relics in dungeons (Tim, 2026-12-22: "They should always be in dungeons. The relics shouldn't be in labyrinths or archaeologies or
// Pentagons or anything; those places are too hard to get to"). From rehome v 2 every relic placed is kept in an ordinary crossing
// as its treasure annex's prize; a record still waiting that was never laid on open ground moves into the crossing nearest its own
// place on her next load; a laid one stays. A live lead's words keep up with where she stands ("27 sections" at 4).
// relic-hunter.ts RELIC_LEADS.dungeon / rehome.v; region-leads.ts dungeonNear, dungeonPass, rehomeFind, nextSkinHunt;
// relic-hunter-run.ts hardPlace, followLeads (the lead's words), leadLock (the name); atlas-view.ts compassGuidance.
import test from "node:test";
import assert from "node:assert/strict";
import { Game, annexWalkable } from "../src/game.ts";
import { freshSave, migrateSave, setCompassChoice } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_LEADS, RELIC_WORDS, findRecord, annexHome, laidFind } from "../src/relic-hunter.ts";
import { regionRecord, rehomeFind, nextSkinHunt, dungeonNear, dungeonPass } from "../src/region-leads.ts";
import { relicRuntime, relicPickList, pickRelicHunt } from "../src/relic-hunter-run.ts";
import { liveRumours, recordRumour } from "../src/leads.ts";
import { compassGuidance } from "../src/atlas-view.ts";
import { annexEligible } from "../src/treasure-annex.ts";
import { pentagonCentre, pentagonAt } from "../src/pentagon.ts";

const D = RELIC_LEADS.dungeon, H = RELIC_LEADS.rehome, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const cheb = (a, b, x, y) => Math.max(Math.abs(a - x), Math.abs(b - y));
const run = (g, ms, t) => { for (let i = 0; i < ms / 50; i++) { t += 50; g.enemies = []; g.update(.05, idle, t); } return t; };
function farGame(seed, at = 200) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= at; x++) save.explored[`${x},0`] = true; Object.assign(save.relicHunt.spider, { owned: true, out: true }); save.level = 30; Object.assign(save.relicHunt.spider, { xp: 900, level: 6 }); // (2026-12-23) fully grown: the exact route (relic-hunter.ts RELIC_GUIDE; the levels below: tests/spider-levels.test.ts)
  regionRecord(save).welcome = "done"; save.relicHunt.leads.at = Object.keys(save.explored).length;
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = at; g.ry = 0; g.loadArea("overworld");
  return { g, save };
}
// An ordinary crossing, never a hard place: a plain dungeon entrance's id (no deep dungeon, canopy, dream, mire or horde) on a
// section no Pentagon covers.
function plainCrossing(save, q) {
  const id = annexHome(q); assert.ok(id, "kept in a crossing"); assert.ok(annexEligible(id, null), `an ordinary crossing (${id})`);
  assert.match(id, /^dungeon:[^:]+:g\d+:-?\d+:-?\d+:dungeon-g\d+-/, "a plain dungeon entrance, not a labyrinth, castle or archaeology site");
  const c = pentagonCentre(q.rx, q.ry); assert.ok(!(c && pentagonAt(save.seed, c.cx, c.cy, () => true)), "not on a Pentagon's ground");
}

test("the data: the kinds a relic may be kept in, and the kinds it never is", () => {
  assert.ok(Object.isFrozen(D) && Object.isFrozen(D.never) && Object.isFrozen(D.allow));
  assert.deepEqual([...D.allow], ["dungeon-entrance:v1", "starfield-deep-annex"]); // (2026-12-23) a Starfield Deep Annex's side level may keep one (RELIC_LEADS.deep)
  for (const k of ["labyrinth", "archaeology", "pentagon", "castle", "dream", "deep-v1", "deep-v2"]) assert.ok(D.never.includes(k), k);
  assert.ok(H.v >= D.v, "the re-homing version carries the rule"); assert.equal(RELIC_WORDS.within, "in a dungeon");
  const { save } = farGame("DUNGEON-DATA"); assert.equal(save.relicHunt.rehome.v, H.v, "every journey takes it on load");
});

test("a re-homed relic, a hunted skin and a picked far relic land in an ordinary crossing, never a hard place, in the same bands", () => {
  for (const seed of ["DUNGEON-A", "DUNGEON-B", "DUNGEON-C"]) {
    const { g, save } = farGame(seed);
    for (const field of ["driversWhip", "plagueMines", "greatbow"]) {
      const m = rehomeFind(save, field, -1, 200, 0); assert.ok(m?.moved, `${seed} ${field} moved`); const q = findRecord(save, field, -1);
      plainCrossing(save, q); const d = cheb(q.rx, q.ry, 200, 0); assert.ok(d >= H.bands[0].min && d <= H.bands[1].max, `${seed} ${field}: ${d} sections, within the bands`);
    }
    const s = nextSkinHunt(save, 200, 0); assert.ok(s); plainCrossing(save, s);
    save.relicHunt.rehome.charges = 3; const row = relicPickList(g, 1e4).rows.find((r) => r.field === "moonbeam" || r.field === "nunchaku"); assert.ok(row, "a far relic to pick");
    const far = cheb(row.rx, row.ry, 200, 0) > H.reach; assert.ok(pickRelicHunt(g, row.id).ok); const p = findRecord(save, row.field, -1);
    if (far) plainCrossing(save, p); else assert.ok(cheb(p.rx, p.ry, 200, 0) <= H.reach);
  }
});

test("a waiting record never laid on open ground moves into the nearest crossing on load, once and the same every time; a laid one stays", () => {
  const out = [];
  for (let k = 0; k < 2; k++) {
    const { g, save } = farGame("DUNGEON-MOVE");
    const q = findRecord(save, "driversWhip", -1); Object.assign(q, { rx: 196, ry: 5, state: "waiting" }); delete q.home; delete q.x; delete q.y;
    const laid = findRecord(save, "plagueMines", -1); Object.assign(laid, { rx: 203, ry: 4, x: 12, y: 9, state: "waiting" }); delete laid.home;
    g.rx = 200; g.ry = 1; g.loadArea("overworld");
    const r = findRecord(save, "driversWhip", -1); plainCrossing(save, r); assert.ok(cheb(r.rx, r.ry, 196, 5) <= D.near, "near its own place"); assert.equal(r.home.near, true); assert.equal(r.state, "waiting");
    assert.deepEqual([laid.rx, laid.ry, laid.x, laid.y, laid.home], [203, 4, 12, 9, undefined], "the laid record stays where it lies");
    const once = JSON.stringify(r); g.rx = 200; g.ry = 0; g.loadArea("overworld"); assert.equal(JSON.stringify(findRecord(save, "driversWhip", -1)), once, "moved once");
    out.push(once);
  }
  assert.equal(out[0], out[1], "deterministic: the same crossing on the same journey");
});

test("the spider leads to the crossing's door, says 'in a dungeon' on the spider, the picker, the lead and the compass, and the same after a reload", () => {
  const { g, save } = farGame("DUNGEON-SAY");
  const q = findRecord(save, "driversWhip", -1); Object.assign(q, { rx: 198, ry: 3, state: "waiting" }); delete q.home; delete q.x; delete q.y;
  const { rumour } = recordRumour(save, { id: "relic:region:1", kind: "relic", cause: "refresh", field: "driversWhip", rx: 198, ry: 3, name: RELIC_LEADS.name, text: "The Relic Hunter turns from the old trail: a driver's post is nearer, east, about 27 sections off." }, "relic-hunter");
  setCompassChoice(save, { pin: { rx: rumour.rx, ry: rumour.ry, name: RELIC_LEADS.name } });
  g.rx = 200; g.ry = 0; g.loadArea("overworld"); let t = run(g, 1200, 1000);
  const r = findRecord(save, "driversWhip", -1), fo = save.relicHunt.spider.focus; plainCrossing(save, r);
  assert.equal(fo.id, "find:driversWhip:-1"); assert.match(fo.name, /in a dungeon$/, "the spider's words"); assert.match(fo.step || "", /^in a dungeon, step 1/);
  const lead = liveRumours(save).find((x) => x.kind === "relic"); assert.deepEqual([lead.rx, lead.ry], [r.rx, r.ry], "the lead follows it");
  assert.doesNotMatch(lead.text, /27 sections/, "the lead's distance is brought up to date"); assert.match(lead.text, /in a dungeon|this section|about \d+ sections? off/);
  assert.match(relicPickList(g, 1e4).rows.find((x) => x.field === "driversWhip").name, /in a dungeon/, "the picker's row");
  assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry], [r.rx, r.ry], "the compass pin follows"); assert.match(compassGuidance(save, { pin: save.guidance.pin }).name, /in a dungeon/, "the compass");
  g.rx = r.rx; g.ry = r.ry; g.loadArea("overworld"); t = run(g, 1200, t); const door = g.map.objects.find((o) => o.id === r.home.door);
  assert.ok(door && door.kind === "dungeon", "its door stands in the section"); const S = relicRuntime(g); assert.deepEqual([S.target.x, S.target.y], [door.x, door.y], "the spider leads to the door");
  const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.rx = g.rx; back.ry = g.ry; back.loadArea("overworld"); run(back, 1200, 1000);
  assert.deepEqual(findRecord(back.save, "driversWhip", -1), findRecord(save, "driversWhip", -1), "the same record after a reload");
  assert.deepEqual([relicRuntime(back).target.x, relicRuntime(back).target.y], [door.x, door.y], "and the same door");
});

test("the Nimbus and a lead's cache stay where they are (no object a dungeon can hold)", () => {
  const { g, save } = farGame("DUNGEON-KEEP"); save.nimbus.find = { v: 2, i: 0, rx: 197, ry: 4, ox: 197, oy: 4, state: "waiting" };
  dungeonPass(save, 200, 0); assert.deepEqual([save.nimbus.find.rx, save.nimbus.find.ry], [197, 4]); assert.ok(!annexHome(save.nimbus.find));
  assert.ok(D.keep.includes("nimbus") && D.keep.includes("regionCache"));
  assert.ok(dungeonNear(save, "driversWhip", -1, 197, 4), "a crossing near it exists for a relic that can be kept"); assert.ok(g);
});

test("an annex behind deadly ground is not a relic's home: the walk from the crossing's way out must reach its threshold safely", () => {
  const mk = (row) => { const w = 12, tiles = Array.from({ length: w * 6 }, (_, i) => ({ x: i % w, y: Math.floor(i / w), kind: "floor", blocked: false }));
    for (let y = 0; y < 6; y++) tiles[y * w + 6] = { x: 6, y, kind: row, blocked: row === "wall" }; return { width: w, tiles, objects: [{ id: "dungeon-exit", kind: "exit", x: 1, y: 2 }], entry: { x: 1, y: 2 } }; };
  const plan = { threshold: { x: 10, y: 3 } };
  assert.equal(annexWalkable(mk("floor"), plan), true, "open ground all the way");
  for (const k of ["lava", "dungeonWater", "abyss", "wall"]) assert.equal(annexWalkable(mk(k), plan), false, `a band of ${k} between`);
  const bridge = mk("lava"); bridge.tiles[4 * 12 + 6] = { x: 6, y: 4, kind: "bridge", blocked: false }; assert.equal(annexWalkable(bridge, plan), true, "a bridge over it");
});
