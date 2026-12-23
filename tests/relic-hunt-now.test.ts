// The hunt in one place (Tim, 2026-12-23: "The spider, the hunt and the compass point at different things... I don't know what I'm
// actively hunting... Relic hunts should also be where we talk to the spider"). Journal → Quests → Relic hunts opens on "Now hunting"
// (what the spider follows, its step, its way at the spider's level, why) with the compass's choice under it; each row has one Hunt
// (the spider and the compass both); "Talk to the spider" opens the long-running chat, whose memory answers "what are you hunting?"
// and takes "hunt <a relic>" through the same Hunt.
// relic-hunter.ts RELIC_HUNT; relic-hunter-run.ts relicHuntNow, pickRelicHunt (huntPin, the compass back), relicTalk, relicPinSync;
// hunter-watch.ts talkContext; hunter-chat.ts firstReply (`act`); menu-journal.ts renderHuntNow, renderRelicPicker.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game } from "../src/game.ts";
import { freshSave, migrateSave, setCompassChoice } from "../src/types.ts";
import { serializeSave, deserializeSave } from "../src/save-codec.ts";
import { RELIC_HUNTER, RELIC_LEADS, RELIC_HUNT, findRecord, annexHome, guideOf, guideArea } from "../src/relic-hunter.ts";
import { regionRecord, rehomeFind } from "../src/region-leads.ts";
import { relicRuntime, relicPickList, pickRelicHunt, relicHuntNow, relicTalk } from "../src/relic-hunter-run.ts";
import { compassGuidance } from "../src/atlas-view.ts";
import { talkContext } from "../src/hunter-watch.ts";
import { firstReply } from "../src/hunter-chat.ts";
import { hashSeed } from "../src/random.ts";

const H = RELIC_LEADS.rehome, idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false };
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
function run(g, ms, t) { const end = t + ms; while (t < end) { t += 50; g.enemies = []; g.update(.05, idle, t); } return t; }
// A Wayfarer far out, the spider at `level`, the Driver's post kept in a dungeon, 3 picks banked, the compass on a quest.
function journey(seed, level = 6) {
  let save: any = freshSave(); save.seed = seed; save = migrateSave(save) || save; save.seed = seed;
  save.explored = {}; for (let x = 0; x <= 200; x++) save.explored[`${x},0`] = true; Object.assign(save.relicHunt.spider, { owned: true, xp: RELIC_HUNTER.levels[level - 1].xp, level }); save.level = 30; regionRecord(save).welcome = "done";
  const g: any = new Game(save, 0); g.paused = false; save.session.paused = false; g.questNotices = []; g.rx = 200; g.ry = 0; g.loadArea("overworld");
  let n = 0; while (!(hashSeed(`${seed}:${H.key}:annex:driversWhip:${n}`) % 1000 < H.annexShare * 1000)) n++;
  save.relicHunt.rehome.n = n; save.relicHunt.rehome.charges = 3; assert.ok(rehomeFind(save, "driversWhip", -1, 200, 0)?.moved); const q = findRecord(save, "driversWhip", -1); assert.ok(annexHome(q));
  setCompassChoice(save, { follow: { kind: "quest", id: "calcine", name: "The Calcine errand" } });
  return { g, save, q };
}
const rowOf = (g, field) => relicPickList(g, 1e4).rows.find((r) => r.field === field);

test("Now hunting: nothing, then the relic she chose, its step, its way at the spider's level, why, and the compass in one line", () => {
  const { g, save, q } = journey("HUNT-NOW");
  let n = relicHuntNow(g); assert.equal(n.on, false); assert.equal(n.text, RELIC_HUNT.none); assert.equal(n.compass, RELIC_HUNT.compass("The Calcine errand"));
  const row = rowOf(g, "driversWhip"); assert.ok(pickRelicHunt(g, row.id).ok); let t = run(g, 1200, 1000);
  n = relicHuntNow(g); assert.equal(n.on, true); assert.equal(n.id, "find:driversWhip:-1"); assert.equal(n.name, "a driver's post in a dungeon");
  assert.equal(n.step, "in a dungeon, step 1"); assert.match(n.where, /^(north|south|east|west)[a-z-]*, about \d+ sections? off$/); assert.equal(n.why, RELIC_HUNT.why.pick); assert.equal(n.why, "you chose it");
  assert.equal(n.compass, RELIC_HUNT.compass(RELIC_HUNT.compassRelic)); assert.equal(n.compassOn, true);
  // at a lower level the same card speaks as that spider can: a rough way
  Object.assign(save.relicHunt.spider, { xp: RELIC_HUNTER.levels[0].xp, level: 1 }); assert.match(relicHuntNow(g).where, /, (near|a few sections off|far off)$|^close by$/);
  Object.assign(save.relicHunt.spider, { xp: RELIC_HUNTER.levels[5].xp, level: 6 });
  // inside its dungeon
  g.rx = q.rx; g.ry = q.ry; g.loadArea("overworld"); t = run(g, 1200, t); const door = g.map.objects.find((o) => o.id === q.home.door);
  Object.assign(g.player, { x: door.x, y: door.y + 1 }); save.session.activeDungeonId = q.home.in; save.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: door.x, y: door.y + 1 }; g.loadArea("dungeon", false); t = run(g, 1200, t);
  n = relicHuntNow(g); assert.equal(n.where, RELIC_HUNT.inDungeon); assert.match(n.step, /^in a dungeon, step 2 of \d+$/);
  // a lead the gauge told, not chosen: "the nearest lead"
  save.relicHunt.spider.focus.by = "lead"; assert.equal(relicHuntNow(g).why, "the nearest lead");
});

test("Hunt is one action: the spider's focus and the compass, from a quest; a quest may take it back; Hunt again restores it free", () => {
  const { g, save, q } = journey("HUNT-ONE"); const row = rowOf(g, "driversWhip"), charges = save.relicHunt.rehome.charges;
  const res = pickRelicHunt(g, row.id); assert.ok(res.ok, res.message); assert.equal(save.relicHunt.rehome.charges, charges - 1, "the 1351 cost: a banked lead");
  assert.equal(save.relicHunt.spider.focus.id, row.id); assert.ok(!save.guidance.follow); assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry, save.guidance.pin.name], [q.rx, q.ry, RELIC_LEADS.name]);
  let t = run(g, 1200, 1000); assert.equal(relicRuntime(g).target?.id, row.id, "the spider on it");
  const after = rowOf(g, "driversWhip"); assert.equal(after.hunting, true, "the hunted row");
  assert.ok(relicPickList(g, 1e4).rows.filter((r) => r.hunting).length === 1, "one row hunted");
  setCompassChoice(save, { follow: { kind: "quest", id: "calcine", name: "The Calcine errand" } }); t = run(g, 1200, t);
  assert.equal(relicHuntNow(g).compassOn, false); assert.equal(relicRuntime(g).target?.id, row.id, "the spider stays on the hunt");
  const back = pickRelicHunt(g, row.id); assert.ok(back.ok && back.restored); assert.equal(back.message, RELIC_HUNT.restored); assert.equal(save.relicHunt.rehome.charges, charges - 1, "free");
  assert.equal(relicHuntNow(g).compassOn, true);
  // across a reload: the same hunt, the same compass
  const B: any = new Game(deserializeSave(serializeSave(save)), 0); B.paused = false; B.save.session.paused = false; B.rx = g.rx; B.ry = g.ry; B.loadArea("overworld"); run(B, 1200, 1000);
  assert.equal(relicHuntNow(B).id, row.id); assert.equal(relicHuntNow(B).compassOn, true); assert.equal(relicRuntime(B).target?.id, row.id);
});

test("the page: the Now hunting card first, one Hunt a row, the hunted row highlighted, and Talk to the spider", () => {
  const j = read("../src/menu-journal.ts"), m = read("../src/main.ts"), css = read("../styles.css");
  assert.match(j, /renderHuntNow\(out,leads\);\s*renderRelicPicker\(out\);/, "the card above the rows");
  assert.match(j, /RELIC_HUNT\.hunting/); assert.match(j, /RELIC_HUNT\.hunt\b/); assert.doesNotMatch(j, /"Hunt this"/, "one label: Hunt");
  assert.match(j, /rowEl\.classList\?\.add\("is-hunting"\)/); assert.match(css, /\.relic-picks \.is-hunting/);
  assert.match(j, /uiButton\(H\.talk,\(\)=>openSpiderTalk\?\.\(\)\)/, "Talk to the spider"); assert.match(m, /settingRow, openHuntBoard, openSpiderTalk \}\)/, "bound to the game's own Talk (hold Pack)");
  assert.match(m, /function openSpiderTalk\(\)\{[^}]*openTalk\(game,REGION_BANNER\.kinds\)/, "the long-running chat, as hold Pack opens it");
  assert.equal(RELIC_HUNT.talk, "Talk to the spider"); assert.match(RELIC_HUNT.talkNote, /offline/);
});

test("the chat: 'what are you hunting?' answers from memory; 'hunt <a relic>' sets the focus and the compass, with no key and offline", () => {
  const { g, save, q } = journey("HUNT-TALK"); const ctx = talkContext(g, {});
  assert.equal(ctx.save, save); assert.equal(typeof ctx.act, "function");
  let r = firstReply(save, "What are you hunting?", { hasKey: false, online: false, act: ctx.act }); assert.equal(r.kind, "memory"); assert.equal(r.text, RELIC_HUNT.said.none);
  r = firstReply(save, "hunt the driver's post", { hasKey: false, online: false, act: ctx.act }); assert.equal(r.kind, "memory"); assert.equal(r.intent, "hunt");
  assert.equal(save.relicHunt.spider.focus.id, "find:driversWhip:-1", "the spider takes it up"); assert.deepEqual([save.guidance.pin.rx, save.guidance.pin.ry], [q.rx, q.ry], "and the compass");
  run(g, 1200, 1000);
  r = firstReply(save, "what are you hunting", { hasKey: false, online: false, act: ctx.act }); assert.match(r.text, /^I am hunting a driver's post in a dungeon \(in a dungeon, step 1\): .+\. You chose it\.$/);
  assert.equal(relicTalk(g, "hunt the glimmering moon teapot")?.text, RELIC_HUNT.said.unknown, "no such relic: says so, changes nothing"); assert.equal(save.relicHunt.spider.focus.id, "find:driversWhip:-1");
  assert.equal(relicTalk(g, "what does Rift Step do?"), null, "anything else goes on to the rules layer"); assert.equal(relicTalk(g, "take me to the castle gate"), null, "a way asked of no relic, too");
  const near = relicTalk(g, "hunt the nearest"); assert.equal(near.intent, "hunt");
});

// THE BUG (Tim, 2026-12-23, his r1382 journey at level 5): "the spider points me to something else... it keeps pointing east". Replayed
// headlessly, the spider followed the live relic lead as it should; the compass did not: a relic lead's pin carried a seeded zone 3
// sections round, its middle up to 2 sections off the relic, and the compass aims at a zone's middle, so the compass and the spider
// pointed at two different places (and a pick left a quest's compass alone). Now the compass aims where the spider aims.
test("the compass and the spider aim at the same place: the relic's section from level 5, the spider's own area's middle below", () => {
  for (const seed of ["AIM-A", "AIM-B", "AIM-C", "AIM-D", "AIM-E"]) for (const level of [2, 3, 5, 6]) {
    const { g, save, q } = journey(seed, level); assert.ok(pickRelicHunt(g, rowOf(g, "driversWhip").id).ok);
    const aim = compassGuidance(save, { pin: save.guidance.pin }), z = aim.zone || { rx: aim.rx, ry: aim.ry };
    const G = guideOf(level), spider = G.lead === "door" ? { rx: q.rx, ry: q.ry } : guideArea(save, "find:driversWhip:-1", q.rx, q.ry, G);
    assert.deepEqual([z.rx, z.ry], [spider.rx, spider.ry], `${seed} level ${level}: the compass aims where the spider aims`);
    run(g, 1200, 1000); const S = relicRuntime(g), p = g.player;
    if (G.lead !== "door") { const want = Math.atan2((spider.ry - g.ry) * 32 + 16 - p.y, (spider.rx - g.rx) * 32 + 16 - p.x), got = Math.atan2(S.ty - p.y, S.tx - p.x); assert.ok(Math.abs(Math.atan2(Math.sin(want - got), Math.cos(want - got))) <= Math.PI / G.dirs + .05, `${seed} level ${level}: the spider's heading toward the same middle`); }
  }
});
