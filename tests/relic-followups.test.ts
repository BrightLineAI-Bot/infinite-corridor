// The pre-publish review's follow-ups on re-homing, treasure-annex relics and hunted skins (2026-12-21): the thread compass's
// floor probe never lays the real relic record; an annex-kept skin cache whose door is missing passes on; an opened annex-kept
// skin record is never trimmed; the Nimbus passes on round its new place; the picker refuses the hunt already on; a pair's
// lead follows its re-homed partner.
// game.ts threadFloorProbe / generatePinnedDungeon, relic-hunter-run.ts annexDoorCheck / pickRelicHunt / followLeads,
// relic-hunter.ts trimSkinHunts, region-leads.ts nextSkinHunt, nimbus-find.ts layNimbusFind.
import test from "node:test";
import assert from "node:assert/strict";
import { Game, threadFloorProbe } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { RELIC_LEADS, findRecord, annexHome, annexRelicFor, crossingUntouched, laidFind, trimSkinHunts } from "../src/relic-hunter.ts";
import { regionRecord, rehomeFind, nextSkinHunt, skinHunts } from "../src/region-leads.ts";
import { relicPickList, pickRelicHunt } from "../src/relic-hunter-run.ts";
import { liveRumours, recordRumour } from "../src/leads.ts";
import { leadAfterStaff } from "../src/skull-clamp-find.ts";
import { layNimbusFind } from "../src/nimbus-find.ts";
import { hashSeed } from "../src/random.ts";

const H = RELIC_LEADS.rehome, K = RELIC_LEADS.skins;
const cheb = (a, b, x, y) => Math.max(Math.abs(a - x), Math.abs(b - y));
function farGame(seed) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; save.relicHunt.spider.owned = true; save.level = 30;
  regionRecord(save).welcome = "done";
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  return { g, save };
}
// A Driver's post re-homed into a crossing (the first move the annex share picks), at that crossing's door (as relic-annex.test.ts).
function annexed(seed) {
  const { g, save } = farGame(seed);
  let n = 0; while (!(hashSeed(`${seed}:${H.key}:annex:driversWhip:${n}`) % 1000 < H.annexShare * 1000)) n++;
  save.relicHunt.rehome.n = n; assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved);
  const q = findRecord(save, "driversWhip", -1); assert.ok(annexHome(q), "kept in a crossing");
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); const door = g.map.objects.find((o) => o.id === q.home.door); assert.ok(door, "its door stands in the section");
  return { g, save, q, door };
}

test("the thread compass's floor probe never lays the real relic record: real entry still pins the annex", () => {
  const { g, save, q, door } = annexed("CEDAR-333"), id = q.home.in, home = JSON.stringify(q.home);
  assert.ok(crossingUntouched(save, id)); assert.ok(!laidFind(q));
  threadFloorProbe(save, id); threadFloorProbe(save, id);
  const r = findRecord(save, "driversWhip", -1);
  assert.ok(!("x" in r) && !("y" in r), "no tile written on the real record"); assert.equal(JSON.stringify(r.home), home, "not passed on");
  assert.ok(crossingUntouched(save, id), "the real history stays unpinned"); assert.equal(annexRelicFor(save, id)?.q, r, "still waits for its annex");
  Object.assign(g.player, { x: door.x, y: door.y + 1 }); save.session.activeDungeonId = id; save.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: door.x, y: door.y + 1 };
  g.loadArea("dungeon", false); const plan = g.map.treasureAnnex;
  assert.ok(plan, "the annex is planned on real entry"); assert.deepEqual(save.consequences.dungeons[id].annexRelic, { v: 1, field: "driversWhip" });
  assert.deepEqual([r.x, r.y], [plan.altar.x, plan.altar.y], "laid on the dais");
});

test("an annex-kept skin cache whose door is missing passes on instead of waiting forever", () => {
  let hit = null;
  for (let k = 0; k < 200 && !hit; k++) {
    const seed = `SKIN-HUNT-${k}`; if (!(hashSeed(`${seed}:${K.key}:annex:0`) % 1000 < H.annexShare * 1000)) continue;
    const a = farGame(seed), q = nextSkinHunt(a.save, 200, 0); if (q && annexHome(q)) hit = { ...a, q };
  }
  assert.ok(hit, "a seed whose skin cache went into a crossing");
  const { g, save, q } = hit, was = q.home.in; q.home.door = "dungeon-door:not-here"; // its predicted door is not in the section (a Pentagon stood there)
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld");
  const r = skinHunts(save).find((p) => p.t === q.t);
  assert.equal(r.state, "waiting"); assert.notEqual(annexHome(r), was, "passed on round the same place");
  assert.ok(cheb(r.rx, r.ry, 200, 0) <= H.bands[1].max, "still round her");
});

test("trimming hunted skin caches never drops an opened annex-kept record, on migrate or when one is made", () => {
  const annexOpened = { t: 0, rx: 5, ry: 5, state: "opened", rarity: "rare", home: { v: 1, ox: 0, oy: 0, b: 0, i: 0, in: "dungeon:X:g1:5:5:d", door: "d", n: 0, from: { rx: 0, ry: 0, i: 0 } }, x: 3, y: 4 };
  const plainOpened = (t) => ({ t, rx: 6 + t, ry: 6, state: "opened", rarity: "rare", x: 1, y: 1 });
  const waiting = (t) => ({ t, rx: 6 + t, ry: 7, state: "waiting", rarity: "rare" });
  // the trim: oldest opened first (never the annex's), then oldest waiting (never the annex's)
  const list = [annexOpened, plainOpened(1), ...Array.from({ length: K.max - 1 }, (_, i) => waiting(i + 2)), waiting(99)];
  const out = trimSkinHunts(list, K.max); assert.equal(out.length, K.max); assert.ok(out.includes(annexOpened)); assert.ok(!out.some((q) => q.t === 1));
  const all = [annexOpened, ...Array.from({ length: K.max + 3 }, (_, i) => waiting(i + 1))], o2 = trimSkinHunts(all, K.max);
  assert.equal(o2.length, K.max); assert.equal(o2[0], annexOpened); assert.equal(o2[1].t, 5, "the oldest four waiting go");
  // migrate keeps it
  const raw: any = JSON.parse(JSON.stringify(freshSave())); raw.relicHunt.skins = { v: 1, n: 40, finds: JSON.parse(JSON.stringify([annexOpened, ...Array.from({ length: K.max + 2 }, (_, i) => plainOpened(i + 1))])) };
  const m: any = migrateSave(raw); assert.equal(m.relicHunt.skins.finds.length, K.max); assert.deepEqual(m.relicHunt.skins.finds[0], annexOpened, "kept whole");
  assert.deepEqual(findRecord(m, K.field, 0), annexOpened, "its annex still finds it");
  // and when the next cache is made past the cap
  const { save } = farGame("SKIN-HUNT-TRIM"); save.relicHunt.skins.finds = JSON.parse(JSON.stringify([annexOpened, ...Array.from({ length: K.max - 1 }, (_, i) => plainOpened(i + 1))])); save.relicHunt.skins.n = K.max;
  const q = nextSkinHunt(save, 200, 0); assert.ok(q); const F = save.relicHunt.skins.finds;
  assert.equal(F.length, K.max); assert.equal(F[0].t, 0, "the annex's opened cache stays"); assert.ok(!F.some((p) => p.t === 1), "the oldest plain opened one goes");
});

test("the Nimbus re-homed passes on round its new place, not back toward the Refuge", () => {
  let save: any = freshSave(); save.seed = "NIMBUS-HOME"; save = migrateSave(save) || save; save.seed = "NIMBUS-HOME"; save.explored = { "0,0": true };
  save.nimbus.find = { v: 2, i: 0, rx: 300, ry: 0, ox: 0, oy: 0, state: "waiting", home: { v: 1, ox: 300, oy: 0, b: 0, i: 0, n: 0, from: { rx: 3, ry: 0, i: 0 } } };
  const map = { tiles: [{ x: 0, y: 0, kind: "grass", blocked: false }], objects: [], settlement: true }; // a town stood there: it cannot hold the rest
  assert.equal(layNimbusFind(map, save, 300, 0, true), null);
  const f = save.nimbus.find; assert.ok(f, "still a site"); assert.ok(f.home, "its home kept");
  assert.ok(cheb(f.rx, f.ry, 300, 0) <= H.bands[0].max && !(f.rx === 300 && f.ry === 0), "the next candidate round its new place");
});

test("picking the hunt already on is refused and spends nothing", () => {
  const { g, save } = farGame("REPEAT-PICK"); save.relicHunt.rehome.charges = 2;
  const row = relicPickList(g).rows.find((r) => r.field === "driversWhip"); assert.ok(row);
  assert.ok(pickRelicHunt(g, row.id).ok); assert.equal(save.relicHunt.rehome.charges, 1);
  const again = relicPickList(g).rows.find((r) => r.id === row.id); assert.ok(again?.hunting);
  const lead = JSON.stringify(liveRumours(save).filter((r) => r.kind === "relic")), n = save.relicHunt.rehome.n;
  const res = pickRelicHunt(g, row.id); assert.equal(res.ok, false); assert.equal(res.message, "The Relic Hunter is already on that trail.");
  assert.equal(save.relicHunt.rehome.charges, 1, "no charge spent"); assert.equal(save.relicHunt.rehome.n, n, "nothing moved");
  assert.equal(JSON.stringify(liveRumours(save).filter((r) => r.kind === "relic")), lead);
  save.relicHunt.rehome.charges = 0; regionRecord(save).gauge = 1e9; const gauge = regionRecord(save).gauge;
  assert.equal(pickRelicHunt(g, row.id).ok, false); assert.equal(regionRecord(save).gauge, gauge, "nor the gauge");
});

test("a pair's lead follows its partner find once re-homed (on arrival, and at once when picked)", () => {
  for (const viaPick of [false, true]) {
    const { g, save } = farGame("PAIR-FOLLOW"); const lead = leadAfterStaff(save, 0, 0); assert.ok(lead, "a lead to the chair"); recordRumour(save, lead, "rampart");
    const before = findRecord(save, "clampChair", -1); const old = { rx: before.rx, ry: before.ry };
    if (viaPick) { save.relicHunt.rehome.charges = 1; const row = relicPickList(g, 1e4).rows.find((r) => r.field === "clampChair"); assert.ok(row); assert.ok(pickRelicHunt(g, row.id).ok); }
    else { assert.ok(rehomeFind(save, "clampChair", -1, 200, 0)?.moved); g.loadArea("overworld"); }
    const q = findRecord(save, "clampChair", -1); assert.notDeepEqual({ rx: q.rx, ry: q.ry }, old, "re-homed");
    const r = liveRumours(save).find((p) => p.kind === "mindPair"); assert.ok(r, "the pair's lead still stands");
    assert.deepEqual([r.rx, r.ry], [q.rx, q.ry], viaPick ? "followed at once" : "followed on arrival");
  }
});
