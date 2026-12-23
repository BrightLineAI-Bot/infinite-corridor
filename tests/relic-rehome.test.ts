// Re-homing, the relic hunt picker and the steady spider (Tim, 2026-12-21: "you shouldn't be forced to go back to section one";
// "go through the relic spider's interface, look for a relic, see it on the map"). relic-hunter.ts RELIC_LEADS.rehome / .pick,
// region-leads.ts rehomeFind / rehomePass, relic-hunter-run.ts tryRegionLead / pickRelicHunt / the station across crossings.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_LEADS, RELIC_HUNTER, findRecord, relicHunterState, senseRelic, homePass } from "../src/relic-hunter.ts";
import { regionRecord, TRIANGULATION, rehomeFind, homeCandidate, fieldFamily, familyOf } from "../src/region-leads.ts";
import { tryRegionLead, relicPickList, pickRelicHunt, relicRuntime, relicLaneWarm } from "../src/relic-hunter-run.ts";
import { liveRumours, rumourZone } from "../src/leads.ts";
import { layWhipFind } from "../src/drivers-whip.ts";
import { LANDSCAPE_VERSION } from "../src/landscape.ts";
import { hashSeed } from "../src/random.ts";
// (phase 2) the next move made to open ground, not into a crossing's annex (RELIC_LEADS.rehome.annexShare; tests/relic-annex.test.ts covers those)
function openGround(save, field) { let n = save.relicHunt.rehome.n; while (hashSeed(`${save.seed}:${H.key}:annex:${field}:${n}`) % 1000 < H.annexShare * 1000) n++; save.relicHunt.rehome.n = n; }

const H = RELIC_LEADS.rehome, cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
// A journey walked straight east from the Refuge to section 200, the spider woken, every find recorded where the world laid it.
function farGame(seed, { at = 200, owned = true } = {}) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= at; x++) save.explored[`${x},0`] = true;
  save.relicHunt.spider.owned = owned; save.level = 30; Object.assign(save.relicHunt.spider, { xp: 900, level: 6 }); // (2026-12-23) fully grown: the exact route (relic-hunter.ts RELIC_GUIDE; the levels below: tests/spider-levels.test.ts)
  const R = regionRecord(save); R.welcome = "done"; R.gauge = 0;
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = at; g.ry = 0; g.loadArea("overworld");
  return { g, save, R };
}
// (2026-12-22) The open-ground rules of release 1351, as a journey before relics went into dungeons (rehome v 1): still the
// placement when no crossing in the bands can keep a relic (region-leads.ts rehomeFind's fallback).
const openGround1 = (save) => { save.relicHunt.rehome.v = 1; };
const run = (g, ms, t = 1000) => { for (let i = 0; i < ms / 50; i++) { t += 50; g.enemies = []; g.update(.05, idle, t); } return t; };

test("the data: re-homing and the picker are tables; every find's own family is a real family", () => {
  assert.equal(H.v, 3, "2 from 2026-12-22: relics are kept in dungeons (RELIC_LEADS.dungeon); 3 from 2026-12-23: a share below a Starfield Deep Annex's floors (RELIC_LEADS.deep)"); assert.ok(H.reach >= 24 && H.reach <= 48); assert.equal(H.bands.length, 2); assert.ok(H.bands[0].min >= 6 && H.bands[0].max <= H.bands[1].min && H.bands[1].max <= H.reach);
  assert.ok(H.farShare > 0 && H.farShare < .5, "mostly near, some far"); assert.ok(RELIC_LEADS.pick.charges >= 1);
  for (const f of ["driversWhip", "bendersGourd", "skyHammer", "greatbow", "striderRig"]) assert.ok(fieldFamily(f), f);
  assert.equal(fieldFamily("moonbeam"), null, "a find with no family may land in any");
});

test("an old save opts in once: the re-homing record is added, unknown fields kept, idempotent", () => {
  const raw: any = JSON.parse(JSON.stringify(freshSave())); delete raw.relicHunt.rehome; raw.relicHunt.extra = 3;
  const m: any = migrateSave(raw); assert.deepEqual({ v: m.relicHunt.rehome.v, n: m.relicHunt.rehome.n, charges: m.relicHunt.rehome.charges }, { v: H.v, n: 0, charges: 0 }); assert.equal(m.relicHunt.extra, 3);
  m.relicHunt.rehome.mine = "kept"; m.relicHunt.rehome.charges = 99;
  const again: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.equal(again.relicHunt.rehome.mine, "kept"); assert.equal(again.relicHunt.rehome.charges, RELIC_LEADS.pick.charges, "charges are bounded");
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(again))).relicHunt, again.relicHunt);
});

test("re-homing is deterministic across a reload, keeps the record's state, lands on unseen ground of its family, never moves a laid find", () => {
  const { save } = farGame("REHOME-DET"); openGround1(save);
  openGround(save, "driversWhip"); const before = JSON.parse(JSON.stringify(save));
  const whip = findRecord(save, "driversWhip", -1), from = { rx: whip.rx, ry: whip.ry };
  const m = rehomeFind(save, "driversWhip", -1, 200, 0); assert.ok(m?.moved, "far and never laid: moved");
  const q = findRecord(save, "driversWhip", -1);
  assert.equal(q.state, "waiting"); assert.ok(cheb(q.rx, q.ry, 200, 0) >= H.bands[0].min && cheb(q.rx, q.ry, 200, 0) <= H.bands[1].max, `${q.rx},${q.ry}`);
  assert.deepEqual([q.home.ox, q.home.oy, q.home.from.rx, q.home.from.ry], [200, 0, from.rx, from.ry]);
  assert.ok(!save.explored[`${q.rx},${q.ry}`] && !save.atlas?.[`${q.rx},${q.ry}`], "unexplored, unseen");
  const fam = fieldFamily("driversWhip"); if (!q.home.relaxed) assert.equal(familyOf(save.seed, q.rx, q.ry, LANDSCAPE_VERSION), fam, "its own family");
  // the same save, reloaded before the move, moves it to the same place
  const copy: any = deserializeSave(serializeSave(before)); openGround1(copy); const m2 = rehomeFind(copy, "driversWhip", -1, 200, 0); assert.ok(m2?.moved);
  assert.deepEqual(findRecord(copy, "driversWhip", -1), q);
  // and the moved record survives a save and reload whole
  assert.deepEqual(findRecord(deserializeSave(serializeSave(save)), "driversWhip", -1), q);
  // within reach: kept where it is (the traditional place)
  const near = rehomeFind(save, "driversWhip", -1, q.rx + 3, q.ry); assert.equal(near?.moved, false); assert.deepEqual(findRecord(save, "driversWhip", -1), q);
  // laid (its section seen with it): never moved
  const mite = findRecord(save, "infectorMite", -1); mite.x = 12; mite.y = 14; const snap = JSON.stringify(mite);
  assert.equal(rehomeFind(save, "infectorMite", -1, 200, 0), null); assert.equal(JSON.stringify(findRecord(save, "infectorMite", -1)), snap);
  // opened: never moved
  const gourd = findRecord(save, "bendersGourd", -1); gourd.state = "opened"; assert.equal(rehomeFind(save, "bendersGourd", -1, 200, 0), null);
});

test("a re-homed site its section cannot hold passes on round its new place, never back toward the Refuge", () => {
  const { save } = farGame("REHOME-PASS"); openGround1(save);
  openGround(save, "driversWhip"); assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved); const q = findRecord(save, "driversWhip", -1), first = { rx: q.rx, ry: q.ry, i: q.home.i };
  // the site's section loaded as ground already seen (no tile can be chosen): it passes on
  const map = { width: 32, tiles: Array.from({ length: 32 * 32 }, (_, k) => ({ x: k % 32, y: Math.floor(k / 32), kind: "grass" })), objects: [] };
  assert.equal(layWhipFind(map, save, q.rx, q.ry, false), null);
  const r = findRecord(save, "driversWhip", -1);
  assert.ok(r.home && r.home.i > first.i, "the next candidate round the same place"); assert.ok(r.rx !== first.rx || r.ry !== first.ry);
  assert.ok(cheb(r.rx, r.ry, 200, 0) <= H.bands[1].max, `still round her: ${r.rx},${r.ry}`); assert.ok(Math.abs(r.rx) + Math.abs(r.ry) > 100, "not snapped back to the Refuge's rings (22-34)");
  // a find with no home takes its own pass-on, as before
  const plain = { v: 1, i: 0, rx: 1, ry: 1, state: "waiting" }; assert.equal(homePass(save, plain, "driversWhip"), false);
  // the candidates are pure
  assert.deepEqual(homeCandidate("S", "driversWhip", -1, 5, 5, 0, 7), homeCandidate("S", "driversWhip", -1, 5, 5, 0, 7));
});

test("the one-time reward is intact: the re-homed post is laid once on its new ground, gives the whip once, and the old site holds nothing", () => {
  const { g, save } = farGame("REHOME-ONCE"); openGround1(save);
  const old = { ...findRecord(save, "driversWhip", -1) }; openGround(save, "driversWhip"); assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved); const q = findRecord(save, "driversWhip", -1);
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld");
  const now = findRecord(save, "driversWhip", -1); g.rx = now.rx; g.ry = now.ry; if (!g.map.objects.some((o) => o.kind === "driversPost")) g.loadArea("overworld"); // passed on once: follow it
  const posts = g.map.objects.filter((o) => o.kind === "driversPost"); assert.equal(posts.length, 1, "one post, on its new section");
  Object.assign(g.player, { x: posts[0].x, y: posts[0].y + .6 }); const r1 = g.interact(null, posts[0].id); assert.ok(r1?.ok, r1?.message); assert.equal(findRecord(save, "driversWhip", -1).state, "opened"); assert.equal(save.driversWhip.unlocked, true);
  const r2 = g.interact(null, posts[0].id); assert.ok(!r2?.first, "never twice");
  g.rx = old.rx; g.ry = old.ry; g.loadArea("overworld"); assert.equal(g.map.objects.filter((o) => o.kind === "driversPost").length, 0, "no second site where it once was chosen");
});

test("far out (section 200), a full gauge's leads stay within reach on every seed: never 170 sections home", () => {
  for (const seed of ["ALPHA-1", "BRAVO-22", "CEDAR-333"]) {
    const { g, save, R } = farGame(seed); const ds = [];
    for (let k = 0; k < 4; k++) {
      R.gauge = TRIANGULATION.full; R.tryAt = -1; const lead = tryRegionLead(g); assert.ok(lead, `${seed}: a lead ${k}`);
      const d = cheb(lead.rx, lead.ry, 200, 0); ds.push(d); assert.ok(d <= H.reach, `${seed}: lead ${k} is ${d} sections off`);
      for (const r of liveRumours(save).filter((q) => q.kind === "relic")) { const f = findRecord(save, r.field, Number.isInteger(r.t) ? r.t : -1); if (f) f.state = "opened"; }
    }
    assert.ok(new Set(ds).size > 1, `${seed}: not all at one distance (${ds})`);
  }
});

test("the picker: a banked lead lets her choose a relic; it is re-homed, becomes the live lead with its Atlas area, and the spider's focus", () => {
  const { g, save, R } = farGame("REHOME-PICK");
  let P = relicPickList(g); assert.ok(P.rows.length > 0); assert.equal(P.ready, false, "no lead banked yet");
  assert.equal(pickRelicHunt(g, P.rows[0].id).ok, false, "nothing to spend");
  // a full gauge while a lead stands is banked
  R.gauge = TRIANGULATION.full; R.tryAt = -1; assert.ok(tryRegionLead(g)); R.gauge = TRIANGULATION.full; R.tryAt = -1; assert.equal(tryRegionLead(g), null);
  assert.equal(save.relicHunt.rehome.charges, 1); assert.equal(R.gauge, 0, "banked, the gauge fills again");
  P = relicPickList(g); assert.equal(P.ready, true);
  const row = P.rows.find((q) => q.field === "moonbeam" || q.field === "greatbow") || P.rows.at(-1); assert.ok(row.d > H.reach, "a far one");
  for (const r of P.rows) assert.ok(!/Moon Phase|Greatbow|Whip|Compass/.test(r.name), `hint words, not item names: ${r.name}`);
  const res = pickRelicHunt(g, row.id); assert.ok(res.ok, res.message);
  assert.equal(save.relicHunt.rehome.charges, 0, "spent");
  const q = findRecord(save, row.field, row.t); assert.ok(cheb(q.rx, q.ry, 200, 0) <= H.reach, "re-homed round her");
  const live = liveRumours(save).filter((r) => r.kind === "relic"); assert.equal(live.length, 1, "hers replaces the lead that stood"); assert.equal(live[0].field, row.field);
  assert.ok(rumourZone(save, live[0]), "an Atlas area, not a pin on the tile");
  assert.equal(save.relicHunt.spider.focus.id, row.id); assert.equal(save.relicHunt.spider.focus.by, "pick");
  assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry], [q.rx, q.ry], "the compass, which held only a relic lead, follows it");
  // never switched by itself: a stale-lead refresh leaves her pick alone
  g.rx = q.rx + 30; g.ry = q.ry; for (let i = 0; i < 40; i++) save.explored[`${900 + i},900`] = true; g.loadArea("overworld");
  assert.equal(save.relicHunt.spider.focus.id, row.id); assert.equal(liveRumours(save).filter((r) => r.kind === "relic")[0].field, row.field);
});

// (2026-12-23, Tim: the compass should point where the hunt is) was "quests keep the compass" (releases 1351, 1371): Hunt in Relic
// hunts now takes the compass from a quest; the quest can take it back (tests/spider-target.test.ts).
test("Hunt takes the compass: a pick made while the compass follows a quest points the compass at the relic", () => {
  const { g, save } = farGame("REHOME-QUEST");
  save.relicHunt.rehome.charges = 1; save.guidance = { ...(save.guidance || {}), follow: { kind: "quest", id: "errand" } };
  const row = relicPickList(g).rows[0]; const res = pickRelicHunt(g, row.id); assert.ok(res.ok); const q = findRecord(save, row.field, row.t);
  assert.ok(!save.guidance.follow, "the quest gives up the compass"); assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry], [q.rx, q.ry]); assert.equal(save.relicHunt.spider.focus.id, row.id, "the spider hunts it");
});

test("the steady spider: far out with nothing named it rides on her shoulder; a lead's relic it leads to, staying out across crossings", () => {
  const { g, save, R } = farGame("REHOME-STEADY"); let t = run(g, 1500);
  assert.equal(save.relicHunt.spider.focus, undefined, "nothing within reach, nothing named: no focus"); assert.equal(g.relicHunt.mode, "perch");
  R.gauge = TRIANGULATION.full; R.tryAt = -1; const lead = tryRegionLead(g); assert.ok(lead); t = run(g, 1500, t);
  assert.equal(g.relicHunt.mode, "lead"); const S = relicRuntime(g), bear = S.bear, rad = S.rad; assert.ok(rad > .5);
  g.rx = 201; g.loadArea("overworld"); assert.equal(S.mode, "lead", "still out"); assert.ok(Math.abs(S.rad - rad) < 1e-9 && S.bear === bear, "its station kept, not reset to her feet");
  t = run(g, 200, t); assert.equal(S.mode, "lead"); assert.ok(S.rad > .5);
  // a crossing its hunt cannot be followed into: it stands by at her side
  save.session.activeDungeonId = null; g.loadArea("dungeon", false); t = run(g, 3000, t); assert.equal(S.mode, "lead", "stands by, no climb back"); assert.equal(save.relicHunt.spider.perched, false);
  assert.ok(S.rad <= RELIC_HUNTER.station.wait + .05, "close at her side");
});

test("a deferred lane answer only turns it: no hop, and its bearing eases", () => {
  const { g, R } = farGame("REHOME-LANE"); R.gauge = TRIANGULATION.full; R.tryAt = -1; tryRegionLead(g); let t = run(g, 1500);
  const S = relicRuntime(g); S.seaQ = [{ rx: g.rx, ry: g.ry, dx: 1, dy: 0 }]; S.jump = 0; relicLaneWarm(g);
  assert.ok(S.laneSoft > 0, "soft after an answer"); const b0 = S.bear; t = run(g, 50, t); assert.equal(S.jump, 0, "no hop");
  assert.ok(Math.abs(Math.atan2(Math.sin(S.bear - b0), Math.cos(S.bear - b0))) <= RELIC_HUNTER.station.turnMax * .05 + 1e-6, "eased, never snapped");
});

test("a relic told in an area is not told again on coming back this session", () => {
  const save: any = freshSave(); save.seed = "REHOME-SEEN"; save.relicHunt.spider.owned = true; const S = relicHunterState();
  const relic = { id: "pent-relic-1", kind: "pentRelic", name: "A relic of the Fivefold Court", x: 8, y: 8, state: "waiting", actions: ["read"] };
  const map = { width: 24, tiles: [], objects: [relic] }, other = { width: 24, tiles: [], objects: [] };
  assert.equal(senseRelic(S, save, map, "dungeon", "dungeon:pent", 0, 0, 6, 6, 0, 1, 24).entered.length, 1, "told the first time");
  senseRelic(S, save, other, "dungeon", "dungeon:other", 0, 0, 6, 6, 0, 1, 24);
  assert.equal(senseRelic(S, save, map, "dungeon", "dungeon:pent", 0, 0, 6, 6, 0, 1, 24).entered.length, 0, "back again: not told twice");
});
