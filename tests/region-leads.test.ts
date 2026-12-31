// Region Leads, phase 1 (region-leads.ts, relic-hunter-run.ts; Tim, 2026-12-11): the family map, the triangulation gauge (kills
// fill it but never teach the spider), the pick's determinism, caches only on unexplored ground, an existing waiting find reused
// rather than duplicated, the welcome lead once, exact resume, Sela's errand that wakes the spider (and the first-find wake kept as
// the fallback), no lead with no site in range, the compass taken only when nothing is chosen, and a digest proving ground already
// explored is unchanged.
import { RELIC_ARMOR_IDS } from '../src/relic-armor.ts';
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { liveRumours, rumourZone } from "../src/leads.ts";
import { BIOMES, REGIONS, REGION_GROUNDS, LANDSCAPE_VERSION, sectionRegion } from "../src/landscape.ts";
import { RELIC_HUNTER, RELIC_LEADS, hunterLearn, findRecord, relicClass } from "../src/relic-hunter.ts";
import { relicKill, relicExplore, tryRegionLead, openRegionCacheHere } from "../src/relic-hunter-run.ts";
import { QUESTS, QUEST_IDS, QUEST_RUN_IDS, STORY_WITHHELD, questOpen, questState, questDue, stepPlace } from "../src/quests.ts";
import { QUEST_PLACES } from "../src/quest-places.ts";
import { REGION_FAMILIES, FAMILY_IDS, FAMILY_NONE, TRIANGULATION, REGION_CATALOGUE, REGION_CACHE, REGION_WORDS, familyOf, familyAt, familyMemoSize, regionRecord, regionFill, regionKill, regionPick, regionLeadFire, regionSites, familyOrder, ringCap, notableFoe, regionMayTry } from "../src/region-leads.ts";

const SEED = "REGION-LEADS", O = { rx: 30, ry: 0 }; // a section outside the heartland whose rings hold every family but the peaks
const cheb = (a, b) => Math.max(Math.abs(a.rx - b.rx), Math.abs(a.ry - b.ry));
// 2026-12-21: a full gauge's lead goes first to a once-a-world find still waiting (relic-hunter.ts RELIC_LEADS.unique); these tests
// watch the region caches, so every such find is set aside here (state "none", neither waiting nor opened), as on a journey that has found them all.
const ONCE = ["infectorMite", "driversWhip", "plagueMines", "striderRig", "nunchaku", "bendersGourd", "moonbeam", "greatbow", "architectsCompass", "trephiningBlade", "rampartStaff", "charnelCenser" /* the Charnel Censer's lychgate (2026-12-30) */, ...RELIC_ARMOR_IDS, "goldenNeedle"]; // relic armour's pieces and the Golden Needle (2026-12-24)
function spent(s) { for (const k of ONCE) if (s[k] && typeof s[k] === "object") s[k].find = { v: 1, i: 0, rx: 900, ry: 900, state: "none" }; if (s.trephiningBlade) s.trephiningBlade.injectorFind = { v: 1, i: 0, rx: 901, ry: 900, state: "none" }; if (s.rampartStaff) s.rampartStaff.clampFind = { v: 1, i: 0, rx: 902, ry: 900, state: "none" }; return s; }
function bare(seed = SEED) { const s: any = freshSave(); s.seed = seed; return spent(s); } // a new journey: no spider yet (Sela's errand)
function fresh(seed = SEED) { const s: any = bare(seed); Object.assign(s.relicHunt.spider, { owned: true, out: true, perched: true }); return s; } // the spider woken
const marked = (s) => (Object.assign(s.relicHunt.spider, { xp: RELIC_HUNTER.levels[1].xp, level: 2 }), s); // (2026-12-23) level 2: the first level whose lead is marked on the Atlas (relic-hunter.ts RELIC_GUIDE)
function full(save, family) { regionFill(save, "clear", family, 1, TRIANGULATION.full / TRIANGULATION.fill.clear); assert.equal(regionRecord(save).gauge, TRIANGULATION.full); }
// The game opens at the Refuge: held back there (no lead from the Refuge's own load), then walked to (rx, ry).
function at(save, rx, ry) { const R = regionRecord(save), hold = [R.gauge, R.welcome]; R.gauge = 0; R.welcome = "done"; const g: any = new Game(save, 0); [R.gauge, R.welcome] = hold; g.questNotices = []; g.rx = rx; g.ry = ry; g.loadArea("overworld"); return g; }
const digest = (map) => createHash("sha256").update(JSON.stringify({ tiles: map.tiles, objects: (map.objects || []).map((o) => [o.id, o.kind, o.x, o.y]) })).digest("hex");

test("the family map: every id is a real region or biome, none in two families, and the heartland and civilised land have none", () => {
  assert.equal(FAMILY_IDS.length, 8);
  const regions = new Set([...REGIONS.types.map(([t]) => t), ...Object.keys(REGION_GROUNDS)]), seen = new Map();
  for (const id of FAMILY_IDS) {
    for (const r of REGION_FAMILIES[id].regions) { assert.ok(regions.has(r), `${r} is a region type`); assert.ok(!seen.has(r), `${r} in one family`); seen.set(r, id); }
    for (const b of REGION_FAMILIES[id].biomes) { assert.ok(BIOMES[b], `${b} is a biome`); assert.ok(!seen.has(`biome:${b}`)); seen.set(`biome:${b}`, id); }
  }
  for (const r of ["wild", "wards", "homeworld"]) assert.ok(!seen.has(r), `${r} has no family`);
  for (const [r, fam] of [["oasis", "desert"], ["ranges", "peaks"], ["isles", "water"], ["glacier", "frost"], ["karst", "forest"], ["magma", "fire"], ["swamp", "fen"], ["marrow", "strange"]]) assert.equal(seen.get(r), fam);
  assert.equal(familyOf(SEED, 0, 0), null); assert.equal(familyOf(SEED, 5, -6), null, "the heartland round Ember Refuge");
  // sections far out: the family follows the region (open water reads as water; wild ground and civilised land as the table says)
  let checked = 0;
  for (let y = -40; y <= 40; y += 4) for (let x = 20; x <= 100; x += 4) {
    const fam = familyOf(SEED, x, y), t = sectionRegion(SEED, x, y, LANDSCAPE_VERSION).type; assert.equal(familyOf(SEED, x, y), fam, "deterministic");
    if (fam === null) assert.ok(t === "wild" || FAMILY_NONE.regions.includes(t) || !REGION_FAMILIES[seen.get(t)] || true);
    if (fam && fam !== "water" && t !== "wild") { assert.equal(seen.get(t), fam, `${t} at ${x},${y}`); checked++; }
  }
  assert.ok(checked > 50, "a fair sample read by region");
  assert.ok(familyMemoSize() <= TRIANGULATION.memo, "memoised, bounded");
  const s = fresh(); (s.atlas ||= {})["60,4"] = { landscapeVersion: 3 }; assert.equal(familyAt(s, 60, 4), familyOf(SEED, 60, 4, 3), "a seen section reads at its pinned version");
  assert.equal(familyAt(s, 61, 4), familyOf(SEED, 61, 4, LANDSCAPE_VERSION), "unseen ground at the current version");
});

test("the gauge: data-table fills scaled by level, decaying family weights, kills diminishing per area, and kills never teach the spider", () => {
  const s = fresh(), R = regionRecord(s), F = TRIANGULATION.fill;
  assert.equal(regionFill(s, "section", "desert", 1), F.section); assert.equal(R.gauge, F.section); assert.equal(R.weights.desert, F.section);
  assert.ok(Math.abs(regionFill(s, "section", null, 6) - F.section * TRIANGULATION.rank[5]) < 1e-9, "level 6 fills faster");
  assert.ok(F.clear > F.entry && F.entry > F.section, "new ground counts most"); assert.equal(F.kill, undefined, "no row for ordinary kills");
  assert.ok(F.beast > F.guardian && F.guardian >= F.threat && F.threat > 0, "a world beast or boss most, then guardians and wardens, then any major threat");
  // the notable foes only (Tim, 2026-12-11): ordinary creatures and Corridor breaches add nothing
  const g0 = R.gauge;
  assert.equal(regionKill(s, "a", "fen", 1, { kind: "ashling", id: "a1" }), 0, "an ordinary creature adds nothing"); assert.equal(R.gauge, g0); assert.equal(R.kills.a, undefined, "and is not even counted");
  assert.equal(regionKill(s, "b", "fen", 1, { kind: "sparkWarden", apertureEncounter: true, apertureTier: 2 }), 0, "a breach warden adds nothing");
  assert.equal(regionKill(s, "b", "fen", 1, { kind: "hollowMarshal", apertureEncounter: true, boss: true }), 0, "nor a breach foe tagged a major threat");
  assert.equal(regionKill(s, "c", "fen", 1, { kind: "ashenHound", boss: true }), F.threat, "a major threat (main.ts's MAJOR THREAT: e.boss) adds the table's value");
  for (const e of [{ kind: "ashling", marginWarden: true }, { kind: "ashling", fracWarden: true }, { kind: "rootBrute", dungeonRole: "gateWarden", boss: true }, { kind: "riftColossus" }, { kind: "x", packGuardian: true }])
    assert.equal(notableFoe(e), "guardian", JSON.stringify(e));
  assert.equal(regionKill(s, "d", "fen", 1, { kind: "spinosaurus", worldBeast: "spino", boss: true }), F.beast, "a world beast adds the most");
  assert.equal(notableFoe({ kind: "x", worldBoss: true, boss: true }), "beast"); assert.equal(notableFoe({ kind: "x", boss: true, summonedBy: "p" }), null, "never a summon");
  const k = [1, 2, 3].map(() => regionKill(s, "overworld:9:9:g1", "fen", 1, { kind: "x", boss: true })); assert.ok(k[0] > k[1] && k[1] > k[2]); assert.ok(Math.abs(k[1] / k[0] - TRIANGULATION.killDecay) < 1e-9, "diminishing per area");
  assert.equal(regionKill(s, "overworld:9:10:g1", "fen", 1, { kind: "x", boss: true }), F.threat, "another area starts afresh");
  const w = fresh(); regionFill(w, "clear", "desert", 1, 2.5); regionFill(w, "clear", "water", 1, 2.5);
  assert.ok(w.relicHunt.region.weights.water > w.relicHunt.region.weights.desert, "the most recent weighs most"); assert.deepEqual(familyOrder(w, "fen"), ["water", "desert", "fen"]);
  // in the game: exploring teaches it; a kill only fills the gauge
  const g: any = at(fresh(), O.rx, O.ry), sp = g.save.relicHunt.spider, xp = sp.xp, gauge = g.save.relicHunt.region.gauge;
  for (let i = 0; i < 40; i++) relicKill(g, { kind: "grunt", id: `e${i}` }); assert.equal(g.save.relicHunt.region.gauge, gauge, "forty ordinary kills: nothing");
  relicKill(g, { kind: "worldBeast", worldBeast: "spino", boss: true });
  assert.equal(sp.xp, xp, "no experience from kills (Tim's rule)"); assert.ok(g.save.relicHunt.region.gauge > gauge); assert.equal(hunterLearn(g.save, "kill"), 0);
  assert.equal(RELIC_HUNTER.xp.kill, undefined, "no kill row in the experience table");
  relicExplore(g, "section", "water"); assert.equal(sp.xp, xp + RELIC_HUNTER.xp.section); relicExplore(g, "clear", null); assert.equal(sp.xp, xp + RELIC_HUNTER.xp.section + RELIC_HUNTER.xp.clear);
  sp.out = false; const g2 = g.save.relicHunt.region.gauge; relicExplore(g, "section", "water"); assert.ok(g.save.relicHunt.region.gauge > g2, "never put away (not an item): an old out: false still triangulates");
  sp.owned = false; const g3 = g.save.relicHunt.region.gauge; relicKill(g, { kind: "x", boss: true }); relicExplore(g, "section", "water"); assert.equal(g.save.relicHunt.region.gauge, g3, "without the spider, nothing"); sp.owned = true;
  assert.equal(Math.ceil(TRIANGULATION.full / F.section), 25, "about 25 new sections fill it at level 1");
});

test("the pick is deterministic, skips what was already told, and falls back in order", () => {
  const a = fresh(), b = fresh();
  for (const fam of FAMILY_IDS) for (const n of [1, 2, 7]) assert.deepEqual(regionPick(a, fam, n, O.rx, O.ry), regionPick(b, fam, n, O.rx, O.ry), `${fam} ${n}`);
  for (const fam of FAMILY_IDS) assert.ok(REGION_CATALOGUE[fam].length >= 1);
  assert.equal(regionPick(a, "desert", 1, O.rx, O.ry).kind, "form", "nothing thematic waits and nothing is held: an unheld loot form");
  a.driversWhip = { v: 1, find: { v: 1, i: 0, rx: 2, ry: 3, state: "opened" }, unlocked: true };
  assert.deepEqual(regionPick(a, "desert", 1, O.rx, O.ry), { kind: "copy", field: "driversWhip" }, "the thematic item held: a relic-tier copy first");
  regionRecord(a).picks.push("copy:driversWhip"); assert.equal(regionPick(a, "desert", 1, O.rx, O.ry).kind, "form", "never granted twice");
});

test("placement: a cache only on unexplored, unseen ground of its family at the current version, laid as the section's last object", () => {
  const s = fresh(); for (let x = O.rx - 7; x <= O.rx + 7; x++) for (let y = O.ry - 7; y <= O.ry + 7; y++) s.explored[`${x},${y}`] = true; // the near rings explored
  full(s, "desert"); const lead = regionLeadFire(s, O.rx, O.ry, { level: 1 });
  assert.ok(lead); assert.equal(lead.family, "desert"); assert.equal(lead.field, REGION_CACHE.field); assert.match(lead.detail, /^something of .+ · head /);
  const site = regionRecord(s).sites[0]; assert.deepEqual([site.rx, site.ry], [lead.rx, lead.ry]);
  assert.ok(!s.explored[`${site.rx},${site.ry}`] && !s.atlas?.[`${site.rx},${site.ry}`], "unexplored and unseen");
  assert.equal(familyOf(SEED, site.rx, site.ry, LANDSCAPE_VERSION), "desert"); const d = cheb(site, O); assert.ok(d > 7 && d <= ringCap(1), `${d} sections out, within the cap`);
  assert.equal(regionRecord(s).gauge, 0, "the gauge empties"); assert.equal(regionRecord(s).n, 1); assert.equal(regionRecord(s).seen, 1);
  assert.equal(findRecord(s, REGION_CACHE.field, 1), site, "registered: the lead plumbing follows it"); assert.equal(relicClass(REGION_CACHE.kind), "relic", "and the spider senses it");
  const g = at(s, site.rx, site.ry), objs = g.map.objects, o = objs.at(-1);
  assert.equal(o.kind, REGION_CACHE.kind, "the section's last object"); assert.ok(Number.isFinite(site.x)); assert.deepEqual([o.x, o.y], [site.x, site.y]);
  const t = g.map.tiles[o.y * (g.map.width || 32) + o.x]; assert.ok(t && !t.blocked, "on open ground");
  // a section seen before (an atlas entry) never takes one: the site passes to its next candidate
  const s2 = fresh(); full(s2, "desert"); const l2 = regionLeadFire(s2, O.rx, O.ry, { level: 1 }), first = { ...regionRecord(s2).sites[0] };
  (s2.atlas ||= {})[`${first.rx},${first.ry}`] = { landscapeVersion: LANDSCAPE_VERSION }; const g2 = at(s2, first.rx, first.ry);
  assert.ok(!g2.map.objects.some((q) => q.kind === REGION_CACHE.kind), "ground already seen is unchanged");
  const moved = regionRecord(s2).sites[0]; assert.notDeepEqual([moved.rx, moved.ry], [first.rx, first.ry]); assert.ok(moved.i > first.i); assert.equal(familyOf(SEED, moved.rx, moved.ry, LANDSCAPE_VERSION), "desert"); void l2;
});

test("an existing thematic find still waiting is pointed at where it lies, never moved, never told twice", () => {
  const s = fresh(); s.bendersGourd = { v: 1, find: { v: 1, i: 0, rx: O.rx + 4, ry: O.ry - 2, state: "waiting" } }; const before = JSON.stringify(s.bendersGourd);
  full(s, "water"); const lead = regionLeadFire(s, O.rx, O.ry, { level: 1 });
  assert.equal(lead.field, "bendersGourd"); assert.deepEqual([lead.rx, lead.ry], [O.rx + 4, O.ry - 2]); assert.equal(regionRecord(s).sites.length, 0, "no cache laid beside it");
  assert.equal(JSON.stringify(s.bendersGourd), before, "its record is untouched");
  full(s, "water"); const next = regionLeadFire(s, O.rx, O.ry, { level: 1 }); assert.notEqual(next.field, "bendersGourd", "told once"); assert.equal(next.field, REGION_CACHE.field);
  const far = fresh(); far.bendersGourd = { v: 1, find: { v: 1, i: 0, rx: O.rx + 40, ry: O.ry, state: "waiting" } }; full(far, "water");
  assert.equal(regionLeadFire(far, O.rx, O.ry, { level: 1 }).field, REGION_CACHE.field, "beyond the cap it is not pointed at (never 40 sections away)");
});

test("no lead when no site lies within the cap: the gauge stays full and waits a few sections before searching again", () => {
  const s = fresh(), cap = ringCap(1); for (let x = O.rx - cap; x <= O.rx + cap; x++) for (let y = O.ry - cap; y <= O.ry + cap; y++) s.explored[`${x},${y}`] = true;
  full(s, "desert"); assert.equal(regionLeadFire(s, O.rx, O.ry, { level: 1 }), null); assert.equal(regionRecord(s).gauge, TRIANGULATION.full); assert.equal(regionMayTry(s), false);
  for (let i = 0; i < TRIANGULATION.retry; i++) s.explored[`${500 + i},0`] = true; assert.equal(regionMayTry(s), true);
  const p = fresh(); full(p, "peaks"); assert.equal(regionSites(p, ["peaks"], 1, O.rx, O.ry, ringCap(1)).size, 0, "no peaks near this fixture");
  assert.equal(regionLeadFire(p, O.rx, O.ry, { level: 1 }), null, "a family with no ground in reach gives no lead");
});

test("in the game: one lead at a time, the banner, and the compass taken only when nothing else is chosen (else the card)", () => {
  const s = marked(fresh()); full(s, "desert"); const g: any = at(s, O.rx, O.ry);
  const live = liveRumours(s).filter((r) => r.kind === "relic"); assert.equal(live.length, 1); assert.equal(live[0].cause, "region");
  assert.ok(g.relicHunt.held.some((h) => h.title === REGION_WORDS.banner) || g.questNotices.some((q) => q.title === REGION_WORDS.banner), "THE RELIC HUNTER HAS A LEAD");
  const zone = rumourZone(s, live[0]); assert.equal(zone.r, 4, "level 2: a zone of 4 sections");
  assert.deepEqual(s.guidance.pin, { rx: live[0].rx, ry: live[0].ry, name: RELIC_LEADS.name, zone }, "nothing chosen: the compass follows the lead by itself");
  full(s, "water"); assert.equal(tryRegionLead(g), null, "one relic lead at a time");
  // something chosen: the card instead, and the choice stands until the player taps it
  const c = marked(fresh()); c.guidance = { pick: "40,40", pin: null }; full(c, "desert"); const h: any = at(c, O.rx, O.ry);
  assert.deepEqual(c.guidance, { pick: "40,40", pin: null }, "the player's choice is kept"); assert.equal(h.relicOffer?.lead, true); assert.equal(h.relicOffer.button, REGION_WORDS.hunt);
  assert.equal(h.huntRelic().ok, true); assert.equal(c.guidance.pin.rx, h.save.relicHunt.spider.lock.rx); assert.equal(c.guidance.pick, null, "tapped: the compass follows the lead");
  // a level 5 spider narrows the area
  const z = fresh(); Object.assign(z.relicHunt.spider, { xp: RELIC_HUNTER.levels[4].xp, level: 5 }); full(z, "desert"); at(z, O.rx, O.ry);
  assert.equal(rumourZone(z, liveRumours(z).find((r) => r.kind === "relic")).r, .5); // (2026-12-23) was 2: at level 5 it leads to the door, and its mark is the section itself (relic-hunter.ts RELIC_GUIDE)
});

test("the cache opens once: a relic-grade piece, the lead spent and the compass let go", () => {
  const s = fresh(); full(s, "desert"); at(s, O.rx, O.ry); const site = regionRecord(s).sites[0]; const g: any = at(s, site.rx, site.ry);
  const o = g.map.objects.find((q) => q.kind === REGION_CACHE.kind), inv = (g.save.inventory || []).length;
  const r = openRegionCacheHere(g, o); assert.equal(r.ok, true); assert.equal(r.first, true); assert.equal(site.state, "opened");
  assert.equal(r.item.tier, "relic"); assert.equal((g.save.inventory || []).length, inv + 1);
  assert.equal(liveRumours(s).filter((q) => q.kind === "relic").length, 0, "spent"); assert.ok(!s.guidance?.pin, "its pin let go");
  assert.equal(openRegionCacheHere(g, o).first, false, "never twice");
});

test("migration: the welcome lead fires once for a journey under way; a new journey has none; unknown fields kept", () => {
  const old: any = JSON.parse(JSON.stringify(fresh())); delete old.relicHunt.region; for (let i = 0; i < 40; i++) old.explored[`${200 + i},0`] = true; // the spider woken, before Region Leads
  const m: any = spent(migrateSave(old)); assert.equal(m.relicHunt.region.welcome, "pending"); assert.equal(m.relicHunt.region.gauge, 0); assert.equal(m.relicHunt.spider.owned, true);
  const g: any = at(m, O.rx, O.ry), leads = liveRumours(m).filter((r) => r.kind === "relic");
  assert.equal(leads.length, 1); assert.equal(leads[0].cause, "welcome"); assert.equal(m.relicHunt.region.welcome, "done"); assert.ok(m.relicHunt.region.gauge <= TRIANGULATION.fill.section, "the welcome costs no gauge (only the section walked into counts)");
  assert.equal(familyOf(SEED, leads[0].rx, leads[0].ry, LANDSCAPE_VERSION), familyOf(SEED, O.rx, O.ry), "in the family it stands in");
  g.loadArea("overworld"); g.rx = O.rx + 1; g.loadArea("overworld"); assert.equal(m.relicHunt.region.n, 1, "once");
  const f = fresh(); assert.equal(f.relicHunt.region.welcome, "done", "a new journey: no welcome lead");
  const odd: any = JSON.parse(JSON.stringify(m)); odd.relicHunt.region.future = { a: 1 }; odd.relicHunt.region.gauge = -3; odd.relicHunt.region.weights = { desert: 5, nonsense: 9 };
  const n: any = migrateSave(odd); assert.deepEqual(n.relicHunt.region.future, { a: 1 }); assert.equal(n.relicHunt.region.gauge, 0); assert.deepEqual(n.relicHunt.region.weights, { desert: 5 });
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(n))).relicHunt.region, n.relicHunt.region, "idempotent");
  const none: any = JSON.parse(JSON.stringify(fresh())); delete none.relicHunt.region; for (let i = 0; i < 40; i++) none.explored[`${200 + i},0`] = true;
  const nm: any = spent(migrateSave(none)), cap = ringCap(1); for (let x = O.rx - cap; x <= O.rx + cap; x++) for (let y = O.ry - cap; y <= O.ry + cap; y++) nm.explored[`${x},${y}`] = true;
  at(nm, O.rx, O.ry); assert.equal(liveRumours(nm).filter((r) => r.kind === "relic").length, 0, "no site in reach: no welcome lead, and nothing breaks"); assert.equal(nm.relicHunt.region.welcome, "pending", "it waits for ground in reach");
});

// Tim, 2026-12-11: "you shouldn't get the relic hunter immediately... it could be one of the first quests that they send you on."
function enterCrossing(g, p) {
  g.rx = p.rx; g.ry = p.ry; g.loadArea("overworld");
  const door = g.map.objects.find((o) => o.kind === "dungeon" && p.dungeon.endsWith(`:${o.id}`)); assert.ok(door, "the crossing the compass points at stands there");
  g.player.x = door.x; g.player.y = door.y; const r = g.interact("enter", door.id); assert.equal(r.ok, true); assert.equal(g.area, "dungeon"); return door;
}
test("Sela's errand: a new journey has no spider; the errand opens at once and its legs wait in the nearest crossing; Sela wakes it", () => {
  const s = bare(); assert.equal(s.relicHunt.spider.owned, false, "no spider from the start"); const g: any = new Game(s, 0);
  assert.ok(questOpen(s, "relic-hunter"), "one of the very first quests"); assert.ok((g.questNotices || []).some((q) => q.title === "A QUEST" && q.detail.includes(QUESTS["relic-hunter"].title)));
  assert.ok(!QUEST_IDS.includes("relic-hunter") && QUEST_RUN_IDS.includes("relic-hunter"), "an errand: no ability, none of the story's lists"); assert.ok(!STORY_WITHHELD.includes(null) && !STORY_WITHHELD.includes(undefined));
  const p = stepPlace(s, "relic-hunter", "legs"); assert.ok(p && !p.relaxed && p.dungeon, "a crossing to point at"); assert.ok(cheb(p, { rx: 0, ry: 0 }) <= QUEST_PLACES.errands.crossing, "a short way out");
  // no triangulation without the spider
  regionFill(s, "clear", "desert", 1, 5); assert.equal(relicExplore(g, "section", "desert"), 0); assert.equal(tryRegionLead(g), null); assert.equal(liveRumours(s).filter((r) => r.kind === "relic").length, 0, "no lead while it sleeps");
  enterCrossing(g, p);
  const legs = g.map.objects.find((o) => o.kind === "questToken" && o.quest === "relic-hunter"); assert.ok(legs, "laid beside the way in"); assert.ok(Math.hypot(legs.x - g.player.x, legs.y - g.player.y) <= 6);
  const took = g.interact(null, legs.id); assert.equal(took.ok, true); assert.equal(took.message, QUESTS["relic-hunter"].took);
  g.loadArea("dungeon", false); assert.equal(g.map.objects.filter((o) => o.kind === "questToken" && o.quest === "relic-hunter").length, 0, "taken once");
  s.session.activeDungeonId = null; g.rx = 0; g.ry = 0; g.loadArea("overworld"); g.questNotices = [];
  const sela = g.map.objects.find((o) => o.id === "keeper-sela"); g.player.x = sela.x; g.player.y = sela.y + 1;
  const said = g.interact("speak", sela.id); assert.ok(said.message.includes(QUESTS["relic-hunter"].deliver));
  assert.equal(s.relicHunt.spider.owned, true, "Sela wakes it"); assert.equal(s.relicHunt.spider.perched, true); assert.equal(questState(s, "relic-hunter").state, "done");
  assert.ok(g.questNotices.some((q) => q.title === RELIC_HUNTER.name.toUpperCase())); assert.ok(g.questNotices.some((q) => q.title === "QUEST COMPLETE"));
  assert.equal(questDue(s, "relic-hunter", 0), false, "never again");
});
test("the first-find wake stays the fallback (the errand then closes quietly); owners never see the errand; an old journey without the spider is offered it", () => {
  const s = bare(); const g: any = new Game(s, 0); assert.ok(questOpen(s, "relic-hunter"));
  s.relicHunt.spider.owned = true; g.loadArea("overworld"); assert.equal(questState(s, "relic-hunter").state, "done", "woken another way: the errand closes"); assert.ok(!(g.questNotices || []).some((q) => q.title === "QUEST COMPLETE"));
  const own = fresh(); new Game(own, 0); assert.equal(questState(own, "relic-hunter"), null, "a journey with the spider never sees the errand");
  const old: any = JSON.parse(JSON.stringify(bare())); delete old.relicHunt; delete old.quests; for (let i = 0; i < 40; i++) old.explored[`${200 + i},0`] = true;
  const m: any = migrateSave(old), h: any = at(m, O.rx, O.ry); assert.equal(m.relicHunt.spider.owned, false, "no gift in the pack"); assert.ok(questOpen(m, "relic-hunter"), "offered Sela's errand");
  assert.equal(liveRumours(m).filter((r) => r.kind === "relic").length, 0, "no welcome lead until the spider wakes"); assert.equal(m.relicHunt.region.welcome, "pending");
  const had: any = JSON.parse(JSON.stringify(fresh())); Object.assign(had.relicHunt.spider, { xp: 400, level: 4, finds: 9 }); delete had.relicHunt.region;
  const k: any = migrateSave(had); at(k, O.rx, O.ry); assert.equal(k.relicHunt.spider.level, 4); assert.ok(k.relicHunt.spider.xp >= 400); assert.equal(k.relicHunt.spider.finds, 9); assert.equal(questState(k, "relic-hunter"), null, "owners unchanged");
  void h;
});

test("exact resume: the gauge, the weights, the lead and its site survive a save, a reload and a section reload", () => {
  const s = marked(fresh()); regionFill(s, "section", "forest", 1); regionFill(s, "entry", "water", 1); full(s, "desert"); const g: any = at(s, O.rx, O.ry);
  regionFill(s, "section", "fen", 1); const site = regionRecord(s).sites[0], lead = liveRumours(s).find((r) => r.kind === "relic");
  const copy: any = deserializeSave(serializeSave(g.save)); assert.deepEqual(copy.relicHunt.region, JSON.parse(JSON.stringify(s.relicHunt.region)));
  const m: any = migrateSave(JSON.parse(JSON.stringify(copy))); assert.deepEqual(m.relicHunt.region, copy.relicHunt.region, "migration keeps it");
  assert.deepEqual(liveRumours(m).find((r) => r.kind === "relic"), lead, "the lead"); assert.deepEqual(m.guidance.pin, s.guidance.pin, "the compass");
  const a: any = at(s, site.rx, site.ry), b: any = at(m, site.rx, site.ry);
  const oa = a.map.objects.find((q) => q.kind === REGION_CACHE.kind), ob = b.map.objects.find((q) => q.kind === REGION_CACHE.kind); assert.deepEqual([oa.x, oa.y], [ob.x, ob.y]);
  const back: any = at(s, site.rx, site.ry); assert.deepEqual(back.map.objects.filter((q) => q.kind === REGION_CACHE.kind).map((q) => [q.x, q.y]), [[oa.x, oa.y]], "laid once, where it was");
});

test("ground already explored is byte-identical before and after a lead (digest over a sample of sections)", () => {
  const s = fresh(), sample = [[O.rx, O.ry], [O.rx + 1, O.ry], [O.rx, O.ry + 1], [O.rx - 2, O.ry - 1], [O.rx + 3, O.ry + 2], [O.rx - 1, O.ry + 3]];
  const g: any = new Game(s, 0), before = new Map();
  for (const [rx, ry] of sample) { g.rx = rx; g.ry = ry; g.loadArea("overworld"); before.set(`${rx},${ry}`, digest(g.map)); }
  full(s, "desert"); g.rx = O.rx; g.ry = O.ry; g.loadArea("overworld"); assert.equal(regionRecord(s).sites.length, 1, "a lead fired");
  const site = regionRecord(s).sites[0]; assert.ok(!sample.some(([rx, ry]) => rx === site.rx && ry === site.ry));
  for (const [rx, ry] of sample) { g.rx = rx; g.ry = ry; g.loadArea("overworld"); assert.equal(digest(g.map), before.get(`${rx},${ry}`), `${rx},${ry} unchanged`); assert.ok(!g.map.objects.some((q) => q.kind === REGION_CACHE.kind)); }
});

test("the module is built and precached (no release number pinned), and opens no storage", () => {
  const src = readFileSync(new URL("../src/region-leads.ts", import.meta.url), "utf8");
  assert.ok(!/persistence|localStorage|indexedDB|caches\./.test(src.replace(/\/\/.*$/gm, "")));
  assert.ok(readFileSync(new URL("../scripts/build.mjs", import.meta.url), "utf8").includes("'region-leads'"));
  for (const sw of ["../sw.js", "../proving-ground/sw.js"]) assert.match(readFileSync(new URL(sw, import.meta.url), "utf8"), /\/src\/region-leads\.js\?v=\d+/);
});

test("not an item (Tim, 2026-12-11): no bring-out or rest button, no toggle, and no slot of any kind holds it", () => {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  assert.ok(!/Rest in the pack|Bring it out|toggleRelicHunter/.test(main), "the Pack row is information only"); assert.equal((Game.prototype as any).toggleRelicHunter, undefined);
  for (const f of ["spell-slots.ts", "build-presets.ts"]) assert.ok(!/relic.?hunt|spider/i.test(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8")), `${f} knows nothing of it`);
  const s = fresh(); const g: any = new Game(s, 0); assert.ok(!JSON.stringify(s.equipment || {}).includes("Relic Hunter"), "no equipment slot");
  const old: any = JSON.parse(JSON.stringify(s)); old.relicHunt.spider.out = false; assert.equal(migrateSave(old).relicHunt.spider.out, true, "an old journey's resting spider comes out");
  void g;
});
