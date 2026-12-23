// The spider points at the relic the compass and the leads name (Tim, 2026-12-22: "I don't know what it's pointing to... the area
// to the west of me, but the spider was pointing me to just a tree or some random location... it points me down, then it starts
// moving around, and it points me up"; then "if I go into Relic hunts and say hunt this relic, the spider should just start
// pointing to that relic"; and "first step, next step, third step"). Synthetic saves only: a Wayfarer far out whose spider kept a
// focus "by lead" on a Nimbus far behind, while her live relic lead and its compass pin lay elsewhere.
// relic-hunter.ts senseRelic (`live`, the far lead's let-go, the series), relicStep; relic-hunter-run.ts liveFocus, pushingOnWay,
// rehomeLive (the Nimbus), pickRelicHunt (the compass), seriesCompass; atlas-view.ts compassGuidance (the step on the compass).
import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave, setCompassChoice } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_HUNTER, RELIC_LEADS, findRecord, annexHome, huntLock, laidFind, setFocus } from "../src/relic-hunter.ts";
import { APERTURE_THRESHOLDS } from "../src/world.ts";
import { regionRecord, rehomeFind } from "../src/region-leads.ts";
import { relicRuntime, relicPickList, pickRelicHunt, liveFocus } from "../src/relic-hunter-run.ts";
import { liveRumours, recordRumour } from "../src/leads.ts";
import { compassGuidance } from "../src/atlas-view.ts";
import { treasureAnnexAct, annexSite } from "../src/treasure-annex.ts";
import { hashSeed } from "../src/random.ts";

const H = RELIC_LEADS.rehome, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const cheb = (a, b, x, y) => Math.max(Math.abs(a - x), Math.abs(b - y));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function run(g, ms, t, input: any = idle, each = null) { const end = t + ms; while (t < end) { t += 50; g.enemies = []; g.update(.05, input, t); each?.(t); } return t; }
const NIMBUS_FOCUS = (rx, ry) => ({ id: "find:nimbus:-1", src: "find", field: "nimbus", rx, ry, name: "a cloud that keeps still", cls: "relic", by: "lead" });
// A Wayfarer at section 200 on a long explored road, the spider out, with:
//  - the Nimbus told 90 sections away (its rest never laid), the spider's focus on it marked "lead" (as Tim's save had it);
//  - a live relic lead (a refreshed one) to a Driver's post brought near her, and the compass pinned on that lead.
function stale(seed = "SPIDER-TARGET-1") {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; save.relicHunt.spider.owned = true; save.relicHunt.spider.out = true; save.level = 30; Object.assign(save.relicHunt.spider, { xp: RELIC_HUNTER.levels[5].xp, level: 6 }); // (2026-12-23) fully grown: its exact route (RELIC_GUIDE); the levels below are tests/spider-levels.test.ts
  regionRecord(save).welcome = "done"; save.relicHunt.leads.at = Object.keys(save.explored).length; // nothing re-homed on its own in these tests unless asked
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0;
  assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved, "the Driver's post comes near her"); const q = findRecord(save, "driversWhip", -1);
  assert.ok(!laidFind(q) && !annexHome(q) || annexHome(q), "a waiting record");
  // the Nimbus, far behind her and opposite the lead's way
  const nrx = 200 - 90 * (Math.sign(q.rx - 200) || 1), nry = -90 * (Math.sign(q.ry) || 1);
  save.nimbus.find = { v: 2, i: 0, rx: nrx, ry: nry, ox: nrx, oy: nry, state: "waiting" }; save.nimbus.quest = { granted: true, told: true, tryAt: -1 };
  recordRumour(save, { id: "nimbus:rest", kind: "nimbus", rx: nrx, ry: nry, name: "A cloud that keeps still", text: "A cloud lies low, far off." }, "nimbus-rest");
  const { rumour } = recordRumour(save, { id: "relic:region:1", kind: "relic", cause: "refresh", field: "driversWhip", rx: q.rx, ry: q.ry, name: RELIC_LEADS.name, text: "The Relic Hunter turns from the old trail." }, "relic-hunter");
  setCompassChoice(save, { pin: { rx: rumour.rx, ry: rumour.ry, name: RELIC_LEADS.name } });
  save.relicHunt.spider.focus = NIMBUS_FOCUS(nrx, nry);
  g.loadArea("overworld");
  return { g, save, q, nimbus: { rx: nrx, ry: nry } };
}

test("a stale far focus marked lead gives way at once to the relic the live relic lead names", () => {
  const { g, save, q } = stale(); let t = run(g, 1200, 1000); const S = relicRuntime(g), fo = save.relicHunt.spider.focus;
  assert.equal(fo?.id, "find:driversWhip:-1", "the focus is the pinned lead's relic, not the Nimbus 90 sections back");
  assert.deepEqual([fo.rx, fo.ry], [q.rx, q.ry]); assert.equal(S.target?.id, fo.id); assert.deepEqual([S.target.rx, S.target.ry], [q.rx, q.ry], "it leads to the record's own section");
  assert.equal(S.turnSaid, fo.id, "and it said where it leads, once");
  // and the Nimbus's own lead, told 90 sections back and never laid, comes near her when its turn comes (rehomeLive)
  save.relicHunt.leads.at = 0; g.loadArea("overworld"); t = run(g, 600, t);
  const n = findRecord(save, "nimbus", -1); assert.ok(cheb(n.rx, n.ry, 200, 0) <= H.reach, `the Nimbus re-homed near her (${n.rx},${n.ry})`);
  const nl = liveRumours(save).find((r) => r.kind === "nimbus"); assert.deepEqual([nl.rx, nl.ry], [n.rx, n.ry], "its lead follows it");
  assert.equal(save.relicHunt.spider.focus.id, "find:driversWhip:-1", "the pinned lead still holds the spider");
});

test("over a walk the bearing stays on the lead's relic: no flipping up and down", () => {
  const { g, save, q } = stale("SPIDER-TARGET-2"); let t = run(g, 1000, 1000); const S = relicRuntime(g), p = g.player;
  const input: any = { state: { x: 0, y: 0 }, consume: () => false, held: () => false }; let on = 0, n = 0, flips = 0, lastV = 0, changes = 0, lastId = save.relicHunt.spider.focus?.id;
  t = run(g, 20000, t, input, () => {
    const vx = S.x - p.x, vy = S.y - p.y, m = Math.hypot(vx, vy) || 1; input.state.x = vx / m; input.state.y = vy / m; // she walks where it leads
    if (S.mode !== "lead" || !Number.isFinite(S.bear)) return; n++;
    const tx = (q.rx - g.rx) * 32 + 16 - p.x, ty = (q.ry - g.ry) * 32 + 16 - p.y; if (Math.abs(wrap(S.bear - Math.atan2(ty, tx))) < 100 * Math.PI / 180) on++;
    const v = Math.sin(S.bear) > .5 ? 1 : Math.sin(S.bear) < -.5 ? -1 : 0; if (v && lastV && v !== lastV) flips++; if (v) lastV = v;
    const id = save.relicHunt.spider.focus?.id; if (id !== lastId) { changes++; lastId = id; }
  });
  assert.ok(n > 300, "it led all the while");
  assert.ok(on / n >= .8, `its bearing kept toward the lead's relic ${(100 * on / n).toFixed(0)}% of the walk`);
  assert.ok(flips <= 2, `its bearing flipped between up and down ${flips} times`);
  assert.equal(changes, 0, "its focus never changed on the walk");
  assert.equal(save.relicHunt.spider.focus.id, "find:driversWhip:-1");
});

test("arriving in the lead's section, it leads to the record's own object, laid on first sight", () => {
  const { g, save, q } = stale("SPIDER-TARGET-3"); let t = run(g, 600, 1000);
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); t = run(g, 1200, t);
  const r = findRecord(save, "driversWhip", -1), S = relicRuntime(g);
  if (annexHome(r)) { const door = g.map.objects.find((o) => o.id === r.home.door); assert.ok(door); assert.deepEqual([S.target.x, S.target.y], [door.x, door.y], "a crossing's door"); return; }
  assert.deepEqual([r.rx, r.ry], [g.rx, g.ry], "laid here"); assert.ok(laidFind(r), "laid on first sight");
  const post = g.map.objects.find((o) => o.kind === "driversPost"); assert.ok(post, "its object stands in the section");
  assert.equal(S.target.id, "find:driversWhip:-1"); assert.deepEqual([S.target.x, S.target.y], [post.x, post.y], "the target is the object itself, not the section's middle");
  const tile = g.map.tiles[Math.round(post.y) * 32 + Math.round(post.x)]; assert.ok(tile && !tile.blocked, "on open ground");
});

test("pushing her own way into a wall no longer turns its way round her (the 'down, then up')", () => {
  const save: any = freshSave(); save.seed = "SPIDER-PUSH"; const g: any = new Game(save, 0);
  const tiles = Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: "savannaGrass", elev: 0, blocked: false }));
  for (let y = 0; y < 32; y++) { tiles[y * 32 + 8].blocked = true; tiles[y * 32 + 8].kind = "rock"; } // a wall west of her
  for (let y = 6; y < 27; y++) { tiles[y * 32 + 20].blocked = true; tiles[y * 32 + 20].kind = "rock"; } // a wall between her and the relic: the way goes round
  g.map = { width: 32, height: 32, exits: { west: 16, east: 16, north: 16, south: 16 }, tiles, objects: [{ id: "star", kind: "fallenStar", name: "star", x: 26, y: 16, state: "closed", actions: ["open"] }], enemySpawns: [] };
  g.enemies = []; g.builds = []; g.projectiles = []; Object.assign(g.player, { x: 9.6, y: 16, facing: "left", hp: 100, stamina: 100, lastMoveVector: { x: -1, y: 0 } });
  Object.assign(save.relicHunt.spider, { owned: true, out: true, perched: false, xp: RELIC_HUNTER.levels[2].xp, level: 3, lock: null }); g.relicHunt = null;
  const push: any = { state: { x: -1, y: 0 }, consume: () => false, held: () => false }; let t = run(g, 1500, 1000, push);
  const S = relicRuntime(g), seen = new Set(); assert.equal(S.target?.name, "star");
  t = run(g, 10000, t, push, () => { if (Number.isFinite(S.wx)) seen.add(`${Math.round(S.wx)},${Math.round(S.wy)}`); });
  assert.ok(g.player.x < 10.2, "she stood against the wall");
  assert.equal(seen.size, 1, `its way point held still (${[...seen].join(" ")})`);
});

// ---------------------------------------------------------------- a pick in Relic hunts is the authority
function picked(seed = "SPIDER-PICK-1") {
  const a = stale(seed), { g, save } = a; save.relicHunt.rehome.charges = 3;
  setCompassChoice(save, { follow: { kind: "quest", id: "calcine", name: "A quest" } }); // the compass on a quest
  const row = relicPickList(g, 1e4).rows.find((r) => r.field === "plagueMines" || r.field === "nunchaku" || r.field === "bendersGourd"); assert.ok(row, "a row to pick");
  const res = pickRelicHunt(g, row.id); assert.ok(res.ok, res.message); const q = findRecord(save, row.field, row.t);
  return { ...a, row, q };
}
// (2026-12-22 follow-up, Tim: "the compass and the spider can be on two separate things. The compass can be on quests... the spider is
// for relics") the pick is the spider's; a quest the compass follows keeps the compass.
// (2026-12-23, Tim: "if you go into relic hunts and it says hunt... the compass should point to that") was "leaves a quest's compass
// where it is" (release 1371): Hunt now takes the compass too, and a quest that takes it back is undone by Hunt on the same row, free.
test("a pick replaces a stale far lead focus, and takes the compass from a quest; Hunt again brings it back, free", () => {
  const { g, save, row, q } = picked(); const fo = save.relicHunt.spider.focus;
  assert.equal(fo.id, row.id); assert.equal(fo.by, "pick");
  assert.ok(!save.guidance.follow, "the quest gives up the compass"); assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry, save.guidance.pin.name], [q.rx, q.ry, RELIC_LEADS.name], "the compass is on the hunt");
  let t = run(g, 1200, 1000); const S = relicRuntime(g); assert.equal(S.target?.id, row.id, "the spider points at the pick at once");
  assert.equal(liveFocus(g).id, row.id);
  setCompassChoice(save, { follow: { kind: "quest", id: "calcine", name: "A quest" } }); t = run(g, 1200, t); assert.equal(liveFocus(g).id, row.id, "a quest takes the compass; the spider stays on its hunt");
  const charges = save.relicHunt.rehome.charges, res = pickRelicHunt(g, row.id); assert.ok(res.ok && res.restored, res.message); assert.equal(save.relicHunt.rehome.charges, charges, "nothing spent");
  assert.ok(!save.guidance.follow); assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry], [q.rx, q.ry]); assert.equal(pickRelicHunt(g, row.id).ok, false, "already on it");
});

test("with nothing on the compass, a pick sets it", () => {
  const { g, save } = stale("SPIDER-PICK-FREE"); save.relicHunt.rehome.charges = 3; setCompassChoice(save, {});
  const row = relicPickList(g, 1e4).rows.find((r) => r.field === "plagueMines" || r.field === "nunchaku" || r.field === "bendersGourd"); assert.ok(pickRelicHunt(g, row.id).ok);
  const q = findRecord(save, row.field, row.t); assert.deepEqual([save.guidance.pin?.rx, save.guidance.pin?.ry], [q.rx, q.ry], "the compass points at the pick");
  run(g, 1200, 1000); assert.equal(relicRuntime(g).target?.id, row.id);
});

test("the spider's lead is not taken from the compass: a pin on another relic's section leaves the spider on its lead", () => {
  const { g, save } = stale("SPIDER-PIN-APART"); let found = null;
  for (const r of relicPickList(g, 1e4).rows) if (r.field !== "driversWhip" && !r.site) { found = r; break; }
  setCompassChoice(save, { pin: { rx: found.rx, ry: found.ry, name: "A place of my own" } }); run(g, 1200, 1000);
  assert.equal(save.relicHunt.spider.focus.id, "find:driversWhip:-1", "the live relic lead, not the pinned section");
});

test("a pick survives a refresh, a re-homing, followLeads, a quest's compass, a hunt card and a nearby relic", () => {
  const { g, save, row } = picked("SPIDER-PICK-2"); let t = run(g, 1000, 1000);
  for (let x = 201; x <= 230; x++) save.explored[`${x},0`] = true; save.relicHunt.leads.at = 0; // a long walk since the lead: refresh and re-homing are due
  g.loadArea("overworld"); t = run(g, 1000, t); assert.equal(save.relicHunt.spider.focus.id, row.id, "refresh and re-homing never turn a pick");
  setCompassChoice(save, { follow: { kind: "quest", id: "calcine", name: "A quest" } }); t = run(g, 1000, t); assert.equal(save.relicHunt.spider.focus.id, row.id, "a quest taking the compass does not take the spider");
  huntLock(save, { id: "find:nimbus:-1", src: "find", field: "nimbus", rx: save.nimbus.find.rx, ry: save.nimbus.find.ry, name: "a cloud", cls: "relic" }); // the Nimbus's own hunt, locked by itself
  t = run(g, 1000, t); const S = relicRuntime(g); assert.equal(S.target?.id, row.id, "a hunt locked by itself on another relic lets go"); assert.equal(save.relicHunt.spider.lock, null);
  g.map.objects.push({ id: "star-near", kind: "fallenStar", name: "a fallen star", x: g.player.x + 2, y: g.player.y, state: "closed", actions: ["open"] }); save.relicHunt.spider.notedAt = -1e9;
  t = run(g, 1500, t); assert.ok(!(game_offer(g)?.another), "no card offers to switch away from the pick"); assert.equal(save.relicHunt.spider.focus.id, row.id);
});
const game_offer = (g) => g.relicOffer;

test("the bearing points at the picked relic's section during a walk, even with a stale hunt locked", () => {
  const { g, save, q, row } = picked("SPIDER-PICK-3"); huntLock(save, { id: "find:nimbus:-1", src: "find", field: "nimbus", rx: save.nimbus.find.rx, ry: save.nimbus.find.ry, name: "a cloud", cls: "relic" });
  let t = run(g, 1000, 1000); const S = relicRuntime(g), p = g.player, input: any = { state: { x: 0, y: 0 }, consume: () => false, held: () => false }; let on = 0, n = 0, other = 0;
  t = run(g, 15000, t, input, () => {
    const vx = S.x - p.x, vy = S.y - p.y, m = Math.hypot(vx, vy) || 1; input.state.x = vx / m; input.state.y = vy / m;
    if (S.mode !== "lead" || !Number.isFinite(S.bear)) return; n++; const r = findRecord(save, row.field, row.t);
    const tx = (r.rx - g.rx) * 32 + (Number.isFinite(r.x) && r.rx === g.rx && r.ry === g.ry ? r.x : 16) - p.x, ty = (r.ry - g.ry) * 32 + (Number.isFinite(r.y) && r.rx === g.rx && r.ry === g.ry ? r.y : 16) - p.y;
    if (Math.abs(wrap(S.bear - Math.atan2(ty, tx))) < 120 * Math.PI / 180) on++; if (S.target?.id !== row.id) other++; // (the way may go round a cliff or out by a lane: within 120 degrees)
  });
  assert.ok(n > 200); assert.equal(other, 0, "its target was the pick all the walk"); assert.ok(on / n >= .8, `toward the pick ${(100 * on / n).toFixed(0)}% of the walk`); assert.equal(S.target.id, row.id); assert.ok(q);
});

// ---------------------------------------------------------------- a relic reached in steps
test("a pair's line: the first step taken, the spider goes straight on to the second, with its step on the compass, across a reload", () => {
  const { g, save } = stale("SPIDER-SERIES-PAIR"); save.relicHunt.rehome.charges = 3;
  const bladeRow = relicPickList(g, 1e4).rows.find((r) => r.field === "trephiningBlade"); assert.ok(bladeRow, "the blade's row");
  save.trephiningBlade.injectorFind = { v: 1, i: 0, rx: g.rx + 6, ry: g.ry + 2, state: "waiting" }; // its partner waits, 6 sections off (2026-12-23: was 3; past a level-6 spider's range of 4 sections, so it is not told as "in range" instead)
  assert.equal(relicPickList(g, 1e4).rows.find((r) => r.field === "trephiningBlade").step, "step 1 of 2", "the picker shows the step");
  assert.ok(pickRelicHunt(g, bladeRow.id).ok); let t = run(g, 1000, 1000); assert.equal(save.relicHunt.spider.focus.id, "find:trephiningBlade:-1");
  assert.match(liveRumours(save).find((r) => r.cause === "pick").text, /step 1 of 2/, "the lead says the step");
  const blade = findRecord(save, "trephiningBlade", -1); blade.state = "opened"; // taken
  const S = relicRuntime(g); const ids = []; t = run(g, 1500, t, idle, () => { if (S.target) ids.push(S.target.id); });
  const fo = save.relicHunt.spider.focus; assert.equal(fo.id, "find:injectorCart:-1", "the next step of the line"); assert.match(fo.step, /^step 2 of 2( · in a dungeon, step 1)?$/); // (2026-12-22) and its annex's door, when it was kept in a dungeon
  assert.ok(!ids.some((id) => id !== "find:trephiningBlade:-1" && id !== "find:injectorCart:-1"), `no detour: ${[...new Set(ids)].join(", ")}`);
  assert.match(g.message || "", /moves on/); { const inj = findRecord(save, "injectorCart", -1); assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry], [inj.rx, inj.ry], "the compass moves on with it"); } // (2026-12-22) where the cart lies now (moved into a dungeon near its place)
  assert.match(compassGuidance(save, { pin: save.guidance.pin }).name, /step 2 of 2/, "the compass says the step");
  const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.rx = g.rx; back.ry = g.ry; back.loadArea("overworld"); run(back, 1200, 1000);
  assert.equal(back.save.relicHunt.spider.focus.id, "find:injectorCart:-1", "the line goes on after a reload"); assert.equal(relicRuntime(back).target?.id, "find:injectorCart:-1"); assert.match(back.save.relicHunt.spider.focus.step, /^step 2 of 2( · in a dungeon, step 1)?$/);
});

// A Driver's post re-homed into a crossing (relic-annex.test.ts's set-up): door, then threshold (or eye wall), lamps, the dais.
function annexed(seed) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; save.relicHunt.spider.owned = true; save.level = 30; regionRecord(save).welcome = "done"; Object.assign(save.relicHunt.spider, { xp: RELIC_HUNTER.levels[5].xp, level: 6 }); // (2026-12-23) fully grown: its exact route (RELIC_GUIDE); the levels below are tests/spider-levels.test.ts
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  let n = 0; while (!(hashSeed(`${seed}:${H.key}:annex:driversWhip:${n}`) % 1000 < H.annexShare * 1000)) n++;
  save.relicHunt.rehome.n = n; save.relicHunt.rehome.charges = 3; save.relicHunt.rehome.v = 2; /* (2026-12-23) a plain crossing's annex: the 1379 rule (rehome v 3 may keep it below a Deep Annex's floors instead: tests/relic-deep-annex.test.ts) */ assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved); const q = findRecord(save, "driversWhip", -1); assert.ok(annexHome(q));
  return { g, save, q };
}
test("an annex's route, step by step in order with the step said, and going on after a reload inside", () => {
  const { g, save, q } = annexed("CEDAR-333"); const row = relicPickList(g, 1e4).rows.find((r) => r.field === "driversWhip"); assert.equal(row.step, "step 1", "outside: the door, no total yet (the row's name says in a dungeon)");
  assert.ok(pickRelicHunt(g, row.id).ok); g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); let t = run(g, 1200, 1000); const S = relicRuntime(g), sp = save.relicHunt.spider;
  const door = g.map.objects.find((o) => o.id === q.home.door); assert.deepEqual([S.target.x, S.target.y], [door.x, door.y], "step 1: the door"); assert.equal(sp.focus.step, "in a dungeon, step 1");
  Object.assign(g.player, { x: door.x, y: door.y + 1 }); save.session.activeDungeonId = q.home.in; save.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: door.x, y: door.y + 1 };
  g.loadArea("dungeon", false); const plan = g.map.treasureAnnex, of = RELIC_HUNTER.series.annex.lamp + (plan.lamps?.length || 0); t = run(g, 1200, t);
  const first = plan.entry === "eye" ? plan.door : plan.threshold; assert.deepEqual([S.target.x, S.target.y], [first.x, first.y]); assert.equal(sp.focus.step, `in a dungeon, step 2 of ${of}`, "step 2: the threshold (or the eye wall)");
  const site = annexSite(save, plan.id); site.stage = plan.type === "lamps" ? "woken" : "open"; site.lit = []; g.loadArea("dungeon", false); t = run(g, 1200, t);
  let k = 3; const said = [];
  if (plan.type === "lamps") for (const lamp of [...plan.lamps].sort((a, b) => a.order - b.order)) {
    assert.deepEqual([S.target.x, S.target.y], [lamp.x, lamp.y], `lamp ${lamp.order}`); assert.equal(sp.focus.step, `in a dungeon, step ${k} of ${of}`); said.push(sp.focus.step);
    if (k === 3) { // a reload in the middle of the route: it goes on from the same step
      const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.loadArea("dungeon", false); run(back, 1200, 1000);
      assert.equal(back.save.relicHunt.spider.focus.step, `in a dungeon, step ${k} of ${of}`, "after a reload"); assert.deepEqual([relicRuntime(back).target.x, relicRuntime(back).target.y], [lamp.x, lamp.y]);
    }
    const o = g.map.objects.find((p) => p.id === lamp.id); treasureAnnexAct(g, o, "light"); t = run(g, 1200, t); k++;
  }
  assert.deepEqual([S.target.x, S.target.y], [plan.altar.x, plan.altar.y], "last: the dais"); assert.equal(sp.focus.step, `in a dungeon, step ${of} of ${of}`);
  if (plan.type !== "lamps") { // no lamps: a reload at the dais keeps the step
    const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.loadArea("dungeon", false); run(back, 1200, 1000);
    assert.equal(back.save.relicHunt.spider.focus.step, `in a dungeon, step ${of} of ${of}`);
  }
  assert.ok(of >= 3, "at least three steps");
});

// ---------------------------------------------------------------- tier chains (Tim, 2026-12-22: "if you get one tier in a series, you go on automatically to the next")
function tiered(seed, top) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; Object.assign(save.relicHunt.spider, { owned: true, out: true }); save.level = 30; regionRecord(save).welcome = "done"; Object.assign(save.relicHunt.spider, { xp: RELIC_HUNTER.levels[5].xp, level: 6 }); // (2026-12-23) fully grown: its exact route (RELIC_GUIDE); the levels below are tests/spider-levels.test.ts
  save.perception.aperture = APERTURE_THRESHOLDS[top - 1]; save.relicHunt.leads.at = Object.keys(save.explored).length;
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  for (let t = 0; t <= top; t++) assert.equal(findRecord(save, "skyHammer", t)?.state, "waiting", `tier ${t}'s fallen star is chosen`);
  save.leads.rumours = save.leads.rumours.filter((r) => r.kind !== "relic"); // no relic lead of its own: the spider's focus is the test's
  return { g, save };
}
const starFocus = (save, t) => { const q = findRecord(save, "skyHammer", t); return setFocus(save, { id: `find:skyHammer:${t}`, src: "find", field: "skyHammer", t, rx: q.rx, ry: q.ry, name: "a fallen star", cls: "relic", by: "pick" }); }; // a hunt she chose (it holds at any distance)
test("taking tier N's find leads straight on to tier N + 1's of the same kind, with its tier said, brought near when far", () => {
  const { g, save } = tiered("SPIDER-TIERS", 3); starFocus(save, 1); let t = run(g, 1000, 1000); const S = relicRuntime(g);
  assert.equal(S.target?.id, "find:skyHammer:1"); assert.match(save.relicHunt.spider.focus.step, /^Infinite tier 1( · in a dungeon, step 1)?$/, "the step says its tier"); // (2026-12-22) and its dungeon, once it is moved into one
  assert.match(relicPickList(g, 1e4).rows.find((r) => r.id === "find:skyHammer:3")?.step || "", /^Infinite tier 3/, "and so does the picker's row");
  findRecord(save, "skyHammer", 1).state = "opened"; const ids = [], said = []; t = run(g, 1500, t, idle, () => { if (S.target) ids.push(S.target.id); if (g.message && !said.includes(g.message)) said.push(g.message); });
  const fo = save.relicHunt.spider.focus; assert.equal(fo.id, "find:skyHammer:2", "straight on to the next tier"); assert.equal(fo.by, "series"); assert.match(fo.step, /^Infinite tier 2( · in a dungeon, step 1)?$/, "its tier (and its annex's door, when it was re-homed into a crossing)");
  assert.ok(!ids.some((id) => id !== "find:skyHammer:1" && id !== "find:skyHammer:2"), `no detour: ${[...new Set(ids)].join(", ")}`);
  assert.ok(said.some((m) => /moves on: a fallen star, Infinite tier 2/.test(m)), `the line says it (${said.join(" | ")})`);
  const q = findRecord(save, "skyHammer", 2); assert.ok(cheb(q.rx, q.ry, 200, 0) <= H.reach, `the next tier's find lies near her (${q.rx},${q.ry})`); assert.deepEqual([fo.rx, fo.ry], [q.rx, q.ry]);
  const back: any = new Game(deserializeSave(serializeSave(save)), 0); back.paused = false; back.save.session.paused = false; back.rx = 200; back.ry = 0; back.loadArea("overworld"); run(back, 1200, 1000);
  assert.equal(relicRuntime(back).target?.id, "find:skyHammer:2", "the line goes on after a reload");
});
test("a tier not reached yet leaves the focus free, and says so", () => {
  const { g, save } = tiered("SPIDER-TIER-WAIT", 2); starFocus(save, 2); let t = run(g, 1000, 1000);
  findRecord(save, "skyHammer", 2).state = "opened"; const said = []; t = run(g, 600, t, idle, () => { if (g.message && !said.includes(g.message)) said.push(g.message); });
  const fo = save.relicHunt.spider.focus; assert.notEqual(fo?.id, "find:skyHammer:3"); assert.notEqual(fo?.by, "series", "no series holds it");
  assert.ok(said.some((m) => /Infinite tier 3, past your Aperture/.test(m)), `the game says the next tier waits (${said.join(" | ")})`);
});
