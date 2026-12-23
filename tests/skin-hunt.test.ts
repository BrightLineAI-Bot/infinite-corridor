// Skins the spider can hunt (Tim, 2026-12-21: "we still need to have a reliable way to find them"): a hunted Wardrobe cache made
// on demand round her (relic-hunter.ts RELIC_LEADS.skins, region-leads.ts nextSkinHunt), chosen in the relic hunt picker or named by
// a share of the gauge's leads, laid on new ground or kept in a crossing's treasure annex, opening to one skin she does not own, once.
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_LEADS, findRecord, annexHome } from "../src/relic-hunter.ts";
import { regionRecord, TRIANGULATION, nextSkinHunt, skinHunts } from "../src/region-leads.ts";
import { relicPickList, pickRelicHunt, tryRegionLead } from "../src/relic-hunter-run.ts";
import { liveRumours } from "../src/leads.ts";
import { COSMETICS, ownsSkin, grantSkin } from "../src/cosmetics.ts";
import { annexSite } from "../src/treasure-annex.ts";
import { hashSeed } from "../src/random.ts";

const K = RELIC_LEADS.skins, H = RELIC_LEADS.rehome;
const inAnnex = (seed, t = 0) => hashSeed(`${seed}:${K.key}:annex:${t}`) % 1000 < H.annexShare * 1000;
function farGame(seed) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; save.relicHunt.spider.owned = true; save.level = 30;
  const R = regionRecord(save); R.welcome = "done"; R.gauge = 0;
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  return { g, save, R };
}
const seedWhere = (ok) => { for (let k = 0; k < 200; k++) { const s = `SKIN-HUNT-${k}`; if (ok(s)) return s; } throw new Error("no seed"); };
const owned = (save) => COSMETICS.filter((c) => ownsSkin(save, c.id)).length;

test("the data, and every journey gets the source once (additive, unknown fields kept)", () => {
  assert.ok(K.share > 0 && K.share < .5); assert.equal(K.site, "a wardrobe cache");
  const raw: any = JSON.parse(JSON.stringify(freshSave())); delete raw.relicHunt.skins;
  const m: any = migrateSave(raw); assert.deepEqual({ v: m.relicHunt.skins.v, n: m.relicHunt.skins.n, finds: m.relicHunt.skins.finds }, { v: 1, n: 0, finds: [] });
  m.relicHunt.skins.extra = 1; m.relicHunt.skins.finds.push({ t: 4, rx: 1, ry: 2, state: "waiting" }, { t: "x" });
  const again: any = migrateSave(JSON.parse(JSON.stringify(m))); assert.equal(again.relicHunt.skins.extra, 1); assert.equal(again.relicHunt.skins.finds.length, 1); assert.equal(again.relicHunt.skins.n, 5, "never reuses a number");
});

test("the picker has a skin row in site words; picking it leads to a cache near her that opens to a skin she does not own, once", () => {
  const seed = seedWhere((s) => !inAnnex(s)), { g, save } = farGame(seed); save.relicHunt.rehome.v = 1; // (2026-12-22) a cache on open ground: the rule before relics went into dungeons, still the fallback when no crossing can keep it
  const row = relicPickList(g).rows.find((r) => r.field === K.field); assert.ok(row?.next, "a skin to hunt while any is unowned"); assert.equal(row.name, K.site);
  for (const r of relicPickList(g).rows) for (const c of COSMETICS) assert.ok(!r.name.includes(c.name), "no skin's name is spoiled");
  save.relicHunt.rehome.charges = 1; const res = pickRelicHunt(g, row.id); assert.ok(res.ok, res.message); assert.equal(save.relicHunt.rehome.charges, 0);
  const q = skinHunts(save)[0]; assert.ok(q && q.state === "waiting" && !annexHome(q)); assert.ok(Math.max(Math.abs(q.rx - 200), Math.abs(q.ry)) <= H.reach, "near her");
  assert.equal(save.relicHunt.spider.focus.id, `find:${K.field}:${q.t}`); assert.equal(liveRumours(save).filter((r) => r.kind === "relic")[0].field, K.field);
  assert.ok(!relicPickList(g).rows.some((r) => r.next), "one waits: no second made");
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); let o = g.map.objects.find((p) => p.id === `wardrobe-cache:hunt:${q.t}`);
  if (!o) { const r = skinHunts(save)[0]; g.rx = r.rx; g.ry = r.ry; g.loadArea("overworld"); o = g.map.objects.find((p) => p.id === `wardrobe-cache:hunt:${r.t}`); } // passed on once: follow it
  assert.ok(o, "laid on its ground"); const before = owned(save), had = COSMETICS.filter((c) => ownsSkin(save, c.id)).map((c) => c.id);
  Object.assign(g.player, { x: o.x, y: o.y + .6 }); const r1 = g.interact(null, o.id); assert.ok(r1?.ok && r1.first, r1?.message);
  assert.equal(owned(save), before + 1); assert.ok(r1.skin && !had.includes(r1.skin.id), "a skin she did not own");
  assert.equal(skinHunts(save)[0].state, "opened");
  const r2 = g.interact(null, o.id); assert.ok(!r2?.first); assert.equal(owned(save), before + 1, "never twice");
  g.loadArea("overworld"); assert.ok(!g.map.objects.some((p) => p.id === o.id && p.state !== "opened"), "not laid again to open");
  assert.ok(relicPickList(g).rows.some((r) => r.next), "another skin to hunt");
});

test("determinism: the same cache after a reload; a reloaded journey keeps it whole", () => {
  const seed = seedWhere((s) => !inAnnex(s)), a = farGame(seed), b = farGame(seed);
  const qa = nextSkinHunt(a.save, 200, 0), qb = nextSkinHunt(deserializeSave(serializeSave(b.save)), 200, 0); assert.deepEqual(qa, qb);
  assert.deepEqual(findRecord(deserializeSave(serializeSave(a.save)), K.field, qa.t), qa);
  assert.equal(nextSkinHunt(a.save, 200, 0).t, qa.t + 1, "the next one numbered on");
});

test("every skin owned: nothing more to hunt, and a gauge lead may name a skin while any is not", () => {
  const seed = seedWhere((s) => !inAnnex(s)), { g, save, R } = farGame(seed);
  let told = 0; while (hashSeed(`${seed}:${K.key}:lead:${told}`) % 1000 >= K.share * 1000) told++; save.relicHunt.leads.told = told;
  R.gauge = TRIANGULATION.full; R.tryAt = -1; const lead = tryRegionLead(g); assert.equal(lead?.cause, "skin"); assert.equal(lead.field, K.field); assert.ok(Math.max(Math.abs(lead.rx - 200), Math.abs(lead.ry)) <= H.reach);
  for (const c of COSMETICS) grantSkin(save, c.id);
  assert.equal(nextSkinHunt(save, 200, 0), null); assert.ok(!relicPickList(g).rows.some((r) => r.next));
});

test("a skin kept in a crossing's treasure annex: on its dais, opening once to an unowned skin", () => {
  let found = null;
  for (let k = 0; k < 200 && !found; k++) {
    const seed = `SKIN-HUNT-${k}`; if (!inAnnex(seed)) continue;
    const { g, save } = farGame(seed); const q = nextSkinHunt(save, 200, 0); if (!annexHome(q)) continue;
    g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); const door = g.map.objects.find((o) => o.id === q.home.door); if (!door || skinHunts(save)[0].home?.in !== q.home.in) continue;
    Object.assign(g.player, { x: door.x, y: door.y + 1 }); save.session.activeDungeonId = q.home.in; save.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: door.x, y: door.y + 1 }; g.loadArea("dungeon", false);
    if (!g.map.treasureAnnex) continue; found = { g, save, q };
  }
  assert.ok(found, "a seed whose skin went into an annex");
  const { g, save, q } = found, plan = g.map.treasureAnnex;
  assert.deepEqual(g.map.annexRelic, { v: 1, field: K.field, t: q.t }); assert.deepEqual([q.x, q.y], [plan.altar.x, plan.altar.y]);
  annexSite(save, plan.id).stage = "open"; g.loadArea("dungeon", false);
  const o = g.map.objects.find((p) => p.id === `wardrobe-cache:hunt:${q.t}`); assert.ok(o, "on the dais"); assert.ok(!g.map.objects.some((p) => p.kind === "annexAltar"));
  const before = owned(save); Object.assign(g.player, { x: o.x, y: o.y + .6 }); const r1 = g.interact(null, o.id); assert.ok(r1?.first, r1?.message); assert.equal(owned(save), before + 1);
  assert.ok(!g.interact(null, o.id)?.first); assert.equal(owned(save), before + 1); assert.equal(skinHunts(save)[0].state, "opened");
  // exact resume inside: the same object, opened
  const copy: any = deserializeSave(serializeSave(save)); const back: any = new Game(copy, 0); back.rx = g.rx; back.ry = g.ry; back.loadArea("dungeon", false);
  assert.equal(back.map.objects.find((p) => p.id === o.id)?.state, "opened");
});
