// Relic follow-ups (2026-12-21, Tim: "yes to all"): tiered finds kept in treasure annexes, the eye wall's hint, the picker's
// warning for a far relic already laid, the land preference for new placements (never farther, never fewer sites), the pair
// leads' words following a re-homed partner, and a Pentagon's relics (the door, then a nudge toward a floor with relics unread).
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_LEADS, RELIC_HUNTER, RELIC_WORDS, findRecord, annexHome, setFocus, ensureRelicHunt, wayWords } from "../src/relic-hunter.ts";
import { regionRecord, rehomeFind, rehomePass, homeSite, landReach, landHas, regionSiteNext } from "../src/region-leads.ts";
import { relicRuntime, relicPickList, pickRelicHunt, pentTickAll } from "../src/relic-hunter-run.ts";
import { annexSite } from "../src/treasure-annex.ts";
import { pentagonPlan, PENTAGON } from "../src/pentagon.ts";
import { PAIR_LEADS } from "../src/injector-find.ts";
import { recordRumour, liveRumours } from "../src/leads.ts";
import { hashSeed } from "../src/random.ts";

const H = RELIC_LEADS.rehome, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const run = (g, ms, t) => { for (let i = 0; i < ms / 50; i++) { t += 50; g.enemies = []; g.update(.05, idle, t); } return t; };
const cheb = (a, b) => Math.max(Math.abs(a.rx - b.rx), Math.abs(a.ry - b.ry));
function journey(seed, extra = (s) => s) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; save.relicHunt.spider.owned = true; save.level = 30; Object.assign(save.relicHunt.spider, { xp: 900, level: 6 }); // (2026-12-23) fully grown: the exact route (relic-hunter.ts RELIC_GUIDE; the levels below: tests/spider-levels.test.ts)
  regionRecord(save).welcome = "done"; extra(save);
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  return { g, save };
}
// A tier's find re-homed into a crossing (the first move the annex share picks for it), and that crossing's door.
function tierAnnexed(seed, field = "skyHammer") {
  const { g, save } = journey(seed);
  let n = 0; while (!(hashSeed(`${seed}:${H.key}:annex:${field}:${n}`) % 1000 < H.annexShare * 1000)) n++;
  save.relicHunt.rehome.n = n; const m = rehomeFind(save, field, 0, 200, 0); assert.ok(m?.moved, "moved");
  const q = findRecord(save, field, 0); assert.ok(annexHome(q), "kept in a crossing");
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); const door = g.map.objects.find((o) => o.id === q.home.door); assert.ok(door, "its door stands in the section");
  return { g, save, q, door };
}
function enter(g, save, q, door) {
  Object.assign(g.player, { x: door.x, y: door.y + 1 }); save.session.activeDungeonId = q.home.in; save.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: door.x, y: door.y + 1 };
  g.loadArea("dungeon", false); return g.map.treasureAnnex;
}

test("a tier's find kept in an annex: laid on the dais, never in the open, given once, the altar pays nothing besides", () => {
  const { g, save, q, door } = tierAnnexed("CEDAR-333");
  assert.ok(!g.map.objects.some((o) => o.kind === "fallenStar"), "not laid on open ground in its section");
  const plan = enter(g, save, q, door); assert.ok(plan, "an annex was planned"); assert.deepEqual(g.map.annexRelic, { v: 1, field: "skyHammer", t: 0 });
  assert.deepEqual([q.x, q.y], [plan.altar.x, plan.altar.y]);
  const site = annexSite(save, plan.id); site.stage = "open"; g.loadArea("dungeon", false);
  const stars = g.map.objects.filter((o) => o.kind === "fallenStar"); assert.equal(stars.length, 1, "the star on the dais"); assert.equal(stars[0].tier, 0);
  assert.ok(!g.map.objects.some((o) => o.kind === "annexAltar"));
  Object.assign(g.player, { x: stars[0].x, y: stars[0].y + .6 }); const r1 = g.interact(null, stars[0].id); assert.ok(r1?.ok && r1.first, r1?.message);
  assert.equal(findRecord(save, "skyHammer", 0).state, "opened"); const r2 = g.interact(null, stars[0].id); assert.ok(!r2?.first, "once");
  // the fallback: a crossing that cannot keep it passes it on (round the same place), and the pass-on keeps the tier
  const b = tierAnnexed("CEDAR-333"), f = findRecord(b.save, "skyHammer", 0), was = f.home.in;
  assert.ok(rehomePass(b.save, f, "skyHammer", 0)); assert.notEqual(f.home?.in, was); assert.equal(f.t, 0);
});

test("the eye wall's hint: once a wall, near it, in the spider's voice", () => {
  const { g, save, q, door } = tierAnnexed("CEDAR-333");
  setFocus(save, { id: "find:skyHammer:0", src: "find", field: "skyHammer", t: 0, rx: q.rx, ry: q.ry, name: "a fallen star", cls: "relic", by: "pick" });
  enter(g, save, q, door); save.consequences.dungeons[q.home.in].annexEye = 1; g.loadArea("dungeon", false);
  const plan = g.map.treasureAnnex; assert.equal(plan.entry, "eye");
  let t = run(g, 1200, 1000); const S = relicRuntime(g); assert.deepEqual([S.target.x, S.target.y], [plan.door.x, plan.door.y], "the way reaches the wall");
  assert.notEqual(g.message, RELIC_HUNTER.eyeHint.text, "not told from afar");
  Object.assign(g.player, { x: plan.door.x, y: plan.door.y + 1 }); g.message = ""; t = run(g, 1200, t);
  assert.equal(g.message, RELIC_HUNTER.eyeHint.text); assert.deepEqual(save.relicHunt.spider.walls, [plan.id]);
  g.message = ""; Object.assign(g.player, { x: plan.door.x + 6, y: plan.door.y + 6 }); t = run(g, 1200, t); Object.assign(g.player, { x: plan.door.x, y: plan.door.y + 1 }); save.playSeconds += 600; t = run(g, 1200, t);
  assert.notEqual(g.message, RELIC_HUNTER.eyeHint.text, "once a wall");
  const copy: any = migrateSave(JSON.parse(JSON.stringify(save))); assert.deepEqual(copy.relicHunt.spider.walls, [plan.id], "kept across a reload");
});

test("the picker warns of a far relic already laid (it stays where it lies) and never blocks the pick", () => {
  const { g, save } = journey("ALPHA-1"); const q = findRecord(save, "driversWhip", -1); Object.assign(q, { rx: 290, ry: 0, x: 10, y: 12, state: "waiting" }); delete q.home;
  save.relicHunt.rehome.charges = 1;
  const row = relicPickList(g).rows.find((r) => r.field === "driversWhip"); assert.ok(row.far); assert.equal(row.warn, RELIC_WORDS.farRow(90));
  const near = relicPickList(g).rows.find((r) => r.field !== "driversWhip" && !r.next); if (near) assert.ok(!near.far || near.d > H.reach);
  const res = pickRelicHunt(g, row.id); assert.ok(res.ok, res.message); assert.ok(res.far); assert.ok(res.message.endsWith(RELIC_WORDS.farPick(90)));
  assert.deepEqual([q.rx, q.ry, q.x, q.y], [290, 0, 10, 12], "it stays put"); assert.equal(save.relicHunt.spider.focus.field, "driversWhip");
});

test("the land preference: within the same ring (never farther), records placed before pass on exactly as they did", () => {
  // known fixtures (tests/relic-more.test.ts search): the first candidate lies over the sea, a ring-mate does not
  for (const [seed, ox, oy, b] of [["ALPHA-1", -150, 80, 0], ["BRAVO-22", 90, -120, 1], ["CEDAR-333", 90, -120, 0]] as const) {
    let s: any = freshSave(); s.seed = seed; s = migrateSave(s) || s; s.seed = seed; const L = landReach(s, ox, oy);
    const a = homeSite(s, "bendersGourd", -1, ox, oy, b), c = homeSite(s, "bendersGourd", -1, ox, oy, b, 0, false, L);
    assert.equal(landHas(L, a.rx, a.ry), false); assert.equal(landHas(L, c.rx, c.ry), true, "reachable over land");
    assert.equal(cheb(a, { rx: ox, ry: oy }), cheb(c, { rx: ox, ry: oy }), "the same ring: as far as before");
  }
  // a new move records the flag; with a boat it is the old choice exactly
  const mk = (boat) => { const s: any = journey("ALPHA-1").save; s.relicHunt.rehome.v = 1; /* (2026-12-22) the open-ground rule, as before relics went into dungeons */ if (boat) s.boat = { ...(s.boat || {}), owned: true }; let n = 0; while (hashSeed(`${s.seed}:${H.key}:annex:bendersGourd:${n}`) % 1000 < H.annexShare * 1000 || hashSeed(`${s.seed}:${H.key}:band:bendersGourd:-1:${n}`) % 1000 < H.farShare * 1000) n++; s.relicHunt.rehome.n = n; return s; };
  const s1 = mk(false), s2 = mk(true), old = homeSite(s2, "bendersGourd", -1, -150, 80, 0); assert.ok(rehomeFind(s1, "bendersGourd", -1, -150, 80)?.moved); assert.ok(rehomeFind(s2, "bendersGourd", -1, -150, 80)?.moved);
  const q1 = findRecord(s1, "bendersGourd", -1), q2 = findRecord(s2, "bendersGourd", -1);
  assert.equal(q1.home.land, 1); assert.equal(q2.home.land, undefined); assert.equal(cheb(q1, { rx: -150, ry: 80 }), cheb(q2, { rx: -150, ry: 80 }));
  assert.ok(landHas(landReach(s1, -150, 80), q1.rx, q1.ry));
  assert.equal(q2.home.b, 0); assert.deepEqual([q2.rx, q2.ry], [old.rx, old.ry], "a boat: the old choice");
  // a record placed before (no flag) passes on as before, boat or none: the next candidate of the old order
  delete s2.boat.owned; const expect = homeSite(s2, "bendersGourd", -1, -150, 80, q2.home.b, q2.home.i + 1, q2.home.relaxed === true);
  assert.ok(rehomePass(s2, q2, "bendersGourd", -1)); assert.deepEqual([q2.rx, q2.ry, q2.home.i], [expect.rx, expect.ry, expect.i]); assert.equal(q2.home.land, undefined);
  // and a region cache site placed before keeps its old pass-on order
  const R = regionRecord(s2), site: any = { t: 1, family: "water", rx: 0, ry: 0, i: 0, ox: -150, oy: 80, cap: 12, state: "waiting", pick: { kind: "relic", key: "x" } }; R.sites.push(site);
  regionSiteNext(s2, site); assert.equal(site.land, undefined);
});

test("lead distance from section 200 is no worse with the land preference (three seeds, re-homed finds and skins)", () => {
  for (const seed of ["ALPHA-1", "BRAVO-22", "CEDAR-333"]) {
    const dist = (boat) => { const s: any = journey(seed).save; if (boat) s.boat = { ...(s.boat || {}), owned: true };
      s.relicHunt.rehome.v = 1; const out = []; for (const field of ["driversWhip", "nunchaku", "bendersGourd", "moonbeam", "greatbow", "plagueMines"]) { const m = rehomeFind(s, field, -1, 200, 0); if (m?.moved) out.push(cheb(m.q, { rx: 200, ry: 0 })); } return out; };
    const before = dist(true), after = dist(false); assert.deepEqual(after, before, `${seed}: the same distances`);
    assert.ok(Math.max(...after) <= H.reach);
  }
});

test("a pair lead that follows its re-homed partner tells the new way and distance", () => {
  const { g, save } = journey("BRAVO-22"); const inj = findRecord(save, "injectorCart", -1); assert.ok(inj);
  Object.assign(inj, { rx: 230, ry: 10, state: "waiting" }); delete inj.x; delete inj.y;
  recordRumour(save, { id: PAIR_LEADS.injector.id, kind: PAIR_LEADS.kind, field: "injector", text: PAIR_LEADS.injector.line("west", 180), rx: 20, ry: 0, name: PAIR_LEADS.injector.name }, "trephining-blade");
  g.loadArea("overworld");
  // (2026-12-22) the cart, never laid on open ground, is moved into the crossing nearest (230, 10) on that load (relics in dungeons)
  const now = findRecord(save, "injectorCart", -1); assert.ok(Math.max(Math.abs(now.rx - 230), Math.abs(now.ry - 10)) <= RELIC_LEADS.dungeon.near);
  const r = liveRumours(save).find((q) => q.id === PAIR_LEADS.injector.id); assert.deepEqual([r.rx, r.ry], [now.rx, now.ry]);
  assert.equal(r.text, PAIR_LEADS.injector.line(wayWords(now.rx - g.rx, now.ry - g.ry), Math.max(Math.abs(now.rx - g.rx), Math.abs(now.ry - g.ry))));
});

// A Pentagon near section 200 on CEDAR-333 (centre 200, 32: tests/relic-more.test.ts search), one of its sections explored.
function pentJourney() { return journey("CEDAR-333", (s) => { s.explored["200,31"] = true; }); }
test("a Pentagon's relics: a record per Pentagon seen within reach, led to its door, listed in the picker", () => {
  const { g, save } = pentJourney(), R = save.relicHunt.pent; assert.ok(R, "made"); const q = R.finds.find((p) => p.cx === 200 && p.cy === 32); assert.ok(q);
  const plan = pentagonPlan(save.seed, 200, 32, q.V), w = plan.world.find((p) => p.key === q.door); assert.equal(w.place, "land");
  assert.deepEqual([q.rx, q.ry, q.x, q.y], [199 + Math.floor(w.out.gx / 32), 31 + Math.floor(w.out.gy / 32), w.out.gx % 32, w.out.gy % 32]); assert.equal(q.state, "waiting");
  const row = relicPickList(g).rows.find((r) => r.id === `find:${RELIC_LEADS.pent.field}:${q.t}`); assert.equal(row.name, RELIC_LEADS.pent.site);
  save.relicHunt.rehome.charges = 1; assert.ok(pickRelicHunt(g, row.id).ok);
  run(g, 1200, 1000); const S = relicRuntime(g); assert.equal(S.target.field, RELIC_LEADS.pent.field);
  assert.deepEqual([S.target.x, S.target.y], [(q.rx - 200) * 32 + q.x, (q.ry - 0) * 32 + q.y], "its door");
  // a reload keeps the record as it was; a second journey makes the same one
  const copy: any = deserializeSave(serializeSave(save)); assert.deepEqual(copy.relicHunt.pent, save.relicHunt.pent);
  assert.deepEqual(pentJourney().save.relicHunt.pent, save.relicHunt.pent);
});

test("inside a Pentagon: no pointer at a floor's relic; on a floor with none left, the way on; spent when the hall is complete", () => {
  const { g, save } = pentJourney(), q = save.relicHunt.pent.finds.find((p) => p.cx === 200 && p.cy === 32), plan = pentagonPlan(save.seed, q.cx, q.cy, q.V);
  setFocus(save, { id: `find:${RELIC_LEADS.pent.field}:${q.t}`, src: "find", field: RELIC_LEADS.pent.field, t: q.t, rx: q.rx, ry: q.ry, name: RELIC_LEADS.pent.site, cls: "relic", by: "pick" });
  const into = (node) => { save.session.activeDungeonId = `${plan.base}:f${node.n + 1}`; save.session.dungeonReturn = { rx: q.rx, ry: q.ry, x: q.x, y: q.y }; g.loadArea("dungeon", false); g.player.x = g.map.entry.x; g.player.y = g.map.entry.y; };
  const relicNode = plan.nodes.find((n) => n.relic !== undefined), plain = plan.nodes.find((n) => n.kind === "outer" && n.relic === undefined);
  into(relicNode); let t = run(g, 1200, 1000); const S = relicRuntime(g);
  assert.ok(!S.target || S.target.src === "object", "the record points at nothing here: her own sense of the area, as before");
  into(plain); t = run(g, 1200, t);
  assert.equal(S.target?.field, RELIC_LEADS.pent.field, "the record leads on"); const o = g.map.objects.find((p) => p.x === S.target.x && p.y === S.target.y && ["buildingStair", "exit", "pentShortcut"].includes(p.kind)); assert.ok(o, "a stair, a door or a link end");
  // exact resume: the same way after a reload
  const copy: any = deserializeSave(serializeSave(save)), back: any = new Game(copy, 0); back.paused = false; copy.session.paused = false; back.questNotices = []; back.rx = g.rx; back.ry = g.ry; back.loadArea("dungeon", false); back.player.x = g.player.x; back.player.y = g.player.y; run(back, 1200, 1000);
  assert.deepEqual([relicRuntime(back).target.x, relicRuntime(back).target.y], [S.target.x, S.target.y]);
  // the hall complete: the record is spent, the focus with it
  const H = save.consequences.dungeons[`${plan.base}:f1`] ||= {}; H.pentRelics = [...Array(PENTAGON.relics.length + (q.V >= 5 ? PENTAGON.sealedRelics.length : 0)).keys()];
  assert.equal(pentTickAll(save), 1); assert.equal(q.state, "opened"); t = run(g, 1200, t); const id = `find:${RELIC_LEADS.pent.field}:${q.t}`; assert.notEqual(save.relicHunt.spider.focus?.id, id);
  assert.ok(!relicPickList(g).rows.some((r) => r.id === id));
  const m: any = ensureRelicHunt(JSON.parse(JSON.stringify(save))); assert.ok(m.pent.finds.some((p) => p.state === "opened"));
});
