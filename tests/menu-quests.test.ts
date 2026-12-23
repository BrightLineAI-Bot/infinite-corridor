// Menus phase 3, the Quests page (Tim, 2026-12-17: "every kind of quest in one place"). The Journal's Quests tab holds a Tracked
// card and seven sub-groups; the old Stories, The Listener, The Watcher and Deep expeditions tabs fold into it whole, and the Pack's
// Relic Hunter rows move to Relic hunts. One card style, one list shared with the compass's hold menu, no save change.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { QUEST_PAGE, questModeOf, questKind, questGroups, questTabsShown, questTabPick, questTracked, questWhere, compassMenuModel } from "../src/atlas-view.ts";
import { relicKindsFound, RELIC_RECORDS } from "../src/relic-hunter.ts";
import { freshSave, migrateSave } from "../src/types.ts";

import { mainSource } from "./main-source.ts";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const main = mainSource(), css = read("../styles.css"), types = read("../src/types.ts");
const fn = (name: string) => { const i = main.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return main.slice(i, main.indexOf("\n}\n", i) + 2); };

test("the sub-groups, in order, with the Journal's old tabs mapped onto them", () => {
  assert.deepEqual(QUEST_PAGE.tabs.map(([id]) => id), ["arcs", "quests", "stories", "relics", "region", "rumours", "done"]);
  assert.deepEqual(QUEST_PAGE.tabs.map(([, l]) => l), ["Main arcs", "Quests", "Stories", "Relic hunts", "Region & world", "Rumours", "Done"]);
  assert.deepEqual(questModeOf("quests"), {}); assert.deepEqual(questModeOf("quests:done"), { sub: "done" }); assert.deepEqual(questModeOf("quests:nonsense"), {});
  assert.deepEqual(questModeOf("arcana"), { sub: "stories" }); assert.deepEqual(questModeOf("gate"), { sub: "arcs", focus: "listener" });
  assert.deepEqual(questModeOf("watcher"), { sub: "arcs", focus: "watcher" }); assert.deepEqual(questModeOf("dungeons"), { sub: "region", focus: "deep" });
  assert.deepEqual(questModeOf("relics"), { sub: "relics" });
  for (const other of ["chronicle", "tome", "taught", "howto:x", "creatures", "glossary", "", undefined]) assert.equal(questModeOf(other as any), null, String(other));
});

test("every kind files under one sub-group with a small type tag; a hidden deed's quest is tagged Deed", () => {
  const groups = new Set(QUEST_PAGE.tabs.map(([id]) => id));
  for (const [k, v] of Object.entries(QUEST_PAGE.kinds)) { assert.ok(groups.has(v.group), k); assert.ok(v.tag && v.tag.length <= 16, k); }
  assert.equal(questKind("deed").tag, "Deed"); assert.equal(questKind("deed").group, "quests"); assert.equal(questKind("nope").group, "quests");
  const g = questGroups([{ title: "W", kind: "watcher" }, { title: "L", kind: "listener" }, { title: "Q", kind: "quest" }, { title: "D", kind: "deed" }, { title: "T", kind: "thread" }, { title: "R", kind: "relic" }, { title: "H", kind: "hunt" }, { title: "C", kind: "challenge" }, { title: "Ru", kind: "rumour" }, { title: "M", kind: "milestone" }, { title: "", kind: "quest" }]);
  assert.deepEqual(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((e) => e.title)])), { arcs: ["W", "L"], quests: ["Q", "D"], stories: ["T"], relics: ["R"], region: ["H", "C"], rumours: ["Ru", "M"], done: [] });
  // every kind main.ts files a lead under is in the table
  const board = fn("activeQuests") + fn("questBoard"), used = new Set([...board.matchAll(/,"([a-z]+)"\)/g), ...board.matchAll(/kind:(?:[^,]*\?)?"([a-z]+)"/g)].map((m) => m[1]));
  for (const k of used) if (!["hunt", "far", "rescue", "quest"].includes(k) || !board.includes(`{kind:"${k}"`)) assert.ok(Object.hasOwn(QUEST_PAGE.kinds, k), k);
  for (const k of ["deed", "hunt", "far", "rescue", "calcine", "errand", "beast", "listener", "watcher", "second", "thread", "story", "relay", "enemy", "relic", "rumour", "milestone", "challenge"]) assert.ok(board.includes(`"${k}"`), `main.ts files a lead as ${k}`);
});

test("a sub-group the player cannot have anything in yet is hidden; the rest say where to go when empty", () => {
  assert.deepEqual(questTabsShown({}).map(([id]) => id), ["arcs", "quests", "stories", "region", "rumours"]);
  assert.deepEqual(questTabsShown({ relics: true, done: 2 }).map(([id]) => id), QUEST_PAGE.tabs.map(([id]) => id));
  for (const id of ["quests", "region", "rumours"]) assert.ok(QUEST_PAGE.empty[id].length > 20 && /\.$/.test(QUEST_PAGE.empty[id]), id);
  assert.match(main, /relics=!!save\.relicHunt\?\.spider\?\.owned\|\|groups\.relics\.length>0\|\|relicKindsFound\(save\)\.found>0/);
  assert.match(main, /if\(watcherTabShown\(save\)\|\|of\("watcher"\)\.length\)arc\("watcher"/, "the Watcher as its tab was: once met");
});

test("the sub-tab asked for, else the one remembered, else Quests; only ever one that is shown", () => {
  const shown = questTabsShown({});
  assert.equal(questTabPick("stories", "region", shown), "stories"); assert.equal(questTabPick(null, "region", shown), "region");
  assert.equal(questTabPick(null, "done", shown), "quests", "a remembered tab no longer shown"); assert.equal(questTabPick("relics", null, shown), "quests");
  // remembered per device (localStorage, guarded), never in the save
  assert.match(main, /const QUEST_TAB_KEY="corridor-quest-tab";/); assert.match(main, /try\{localStorage\.setItem\(QUEST_TAB_KEY,tab\)\}catch\{\}/);
  assert.doesNotMatch(fn("renderQuests"), /save\.(menuSeen|questTab|ui)\b/); assert.doesNotMatch(types, /questTab/, "the sub-tab is never in the save"); assert.match(types, /ensureMenuSeen\(s,raw\)/, "menus phase 7: the one menu record in the save is menuSeen, the new dots (atlas-view.ts MENU_SEEN)");
});

test("the card: where a lead lies from here, a rumour as an area; the Tracked card is the one the compass follows", () => {
  assert.equal(questWhere({ at: { rx: 3, ry: -2 } }, 0, 0), "section 3,-2 · 3 sections north-east");
  assert.equal(questWhere({ at: { rx: 0, ry: 0 } }, 0, 0), "section 0,0 · in this section");
  assert.equal(questWhere({ at: { rx: 9, ry: 9 }, zone: { rx: 5, ry: 0, r: 2.4 } }, 5, 1), "somewhere within 2 sections of 5,0 · 1 section north");
  assert.equal(questWhere({ at: null }, 0, 0), "");
  assert.equal(questTracked([{ title: "a" }, { title: "b", current: true }])?.title, "b"); assert.equal(questTracked([]), null);
  const card = fn("questCard");
  assert.match(card, /const \[next,\.\.\.more\]=sentences\(e\.detail\)/, "one line on what to do next"); assert.match(card, /infoFold\("More",more\)/, "the rest behind an ⓘ fold");
  assert.match(card, /if\(!e\.current\)ctl\(b,"go"\)/, "Point compass here is the card's advance action"); assert.match(card, /uiButton\(T\.stop,\(\)=>\{chooseGuidance\(\);openJournal\(`quests:\$\{sub\}`\)\}\)/);
  assert.match(fn("questPointed"), /compassChoiceIs\(save\.guidance,\{follow:e\.follow\}\)/, "the one matcher (types.ts)");
});

test("one list for the page and the compass's hold menu: the menu keeps its rows and its order", () => {
  assert.match(main, /quests:questBoard\(false\)\.filter\(\(q\)=>q\.compass\)/);
  const board = fn("questBoard");
  assert.ok(board.indexOf("activeQuests()") < board.indexOf("rumourLeads(save)"), "quests under way first, then the rumours");
  assert.match(board, /compass:!!r\.at/, "a rumour with a place, as before"); assert.match(board, /if\(page\)\{/, "milestones, hinted threads and challenges are the page's alone");
  // the model the menu builds from such a list is the one it built from activeQuests and the rumours before
  const quests = [{ title: "Hunt: X", detail: "", at: { rx: 2, ry: 1 }, follow: { kind: "hunt", id: "h1" }, kind: "hunt", compass: true, current: false }, { title: "The Listener", detail: "", at: { rx: 5, ry: 5 }, pin: "The Far Array", kind: "listener", compass: true }, { title: "A rumour", detail: "", at: { rx: 1, ry: 1 }, zone: { rx: 2, ry: 2, r: 3 }, kind: "rumour", compass: true }];
  const m = compassMenuModel({ area: "overworld", here: { rx: 0, ry: 0 }, quests, pin: { rx: 5, ry: 5, name: "The Far Array" } });
  assert.deepEqual(m.groups[0].rows.map((r) => [r.label, r.current]), [["Hunt: X", false], ["The Listener", true], ["A rumour", false]]);
  assert.equal(m.groups[0].rows[1].choose.name, "The Far Array", "the Listener keeps its saved pin name");
});

test("the Journal: the folded tabs are gone, and their pages render, whole, inside Quests", () => {
  // menus phase 5: the Journal's own tab row is gone (World's pages have World's row); every old id still routes
  assert.ok(!main.includes("const JOURNAL_TABS="), "no Journal tab row");
  for (const gone of ["arcana", "gate", "watcher", "dungeons"]) assert.ok(questModeOf(gone), gone);
  assert.match(main, /const quest=questModeOf\(mode\),world=quest\?null:\(worldModeOf\(mode\)\|\|\{sub:"chronicle"\}\);/); assert.match(main, /renderQuests\(out,quest\);if\(!journal\.open\)journal\.showModal\(\);return\}/);
  const arcs = fn("renderArcs");
  assert.match(arcs, /arc\("watcher",WATCHER_ARC\.heading,of\("watcher"\),renderWatcher,/); assert.match(arcs, /arc\("listener",LISTENER_LEAD,of\("listener"\),renderFarGate,/);
  assert.match(arcs, /arc\("calcine","The Calcine"/); assert.match(arcs, /arc\("second",SECOND_WAYFARER\.title,of\("second"\),null,false,renderSecondArc\)/);
  assert.match(arcs, /d\.open=!!open\|\|focus===id/, "a pointer, or a choice waiting, opens the page");
  const page = fn("renderQuests");
  assert.match(page, /else if\(tab==="stories"\)\{const find=listSearch\("stories",body,[^;]*\);body\.append\(find\);cards\(groups\.stories\);renderArcana\(body\);/); assert.match(page, /renderDeep\(body\)/); assert.match(page, /renderRelics\(body,groups\.relics\)/);
  assert.match(fn("renderSecondArc"), /arcanaCard\(out,SECOND_WAYFARER\.title/); assert.doesNotMatch(fn("renderArcana"), /SECOND_WAYFARER/);
  assert.match(fn("renderArcana"), /Scrapbook · \$\{found\.length\} of/, "the Scrapbook is a story now");
  assert.match(fn("renderDeep"), /No formal story has been discovered here\./); assert.match(fn("renderDeep"), /heading\.dataset\.focus="deep"/);
  for (const t of ["Tracked", "Stop pointing", "Point compass here", "Compass points here"]) assert.ok(Object.values(QUEST_PAGE.tracked).includes(t), t);
});

test("Relic hunts: the spider's sense, level and gauge, the live lead, relics found of all; the Pack row points there", () => {
  const r = fn("renderRelics");
  for (const want of ["hunterProgress(save)", "regionStatus(save)", "Triangulation ${gauge}%", "RELIC_HUNTER.levels.length", 'renderHuntNow(out,leads)' /* (2026-12-23) the Now hunting card, was questSubhead(out,"The live lead") */, "relics found"]) assert.ok(r.includes(want), want);
  assert.match(main, /kind:r\.title===RELIC_LEADS\.name\?"relic":"rumour"/, "the relic lead files under Relic hunts");
  assert.match(main, /ctl\(uiButton\("Relic hunts", \(\) => \{ panel\.close\(\); openJournal\("relics"\); \}\), "go"\)/);
  assert.doesNotMatch(main, /rr\.append\(rt, rp, rl\)/, "the gauge row left the Pack");
  const s = freshSave(); assert.deepEqual(relicKindsFound(s), { found: 0, total: RELIC_RECORDS.length });
  s.driversWhip = { ...(s.driversWhip || {}), v: 1, find: { state: "opened", rx: 1, ry: 1 } }; s.skyHammer = { ...(s.skyHammer || {}), v: 1, finds: [{ t: 0, state: "waiting", rx: 1, ry: 1 }, { t: 1, state: "opened", rx: 2, ry: 2 }] };
  assert.equal(relicKindsFound(s).found, 2); assert.equal(relicKindsFound(migrateSave(JSON.parse(JSON.stringify(s)))).found, 2);
});

test("Done is built from what the save holds, each with what it gave", () => {
  const d = fn("questsDone");
  for (const want of ['q?.state==="done"', "Reward: ${Q.name}.", "deedsKnown(save)", 'c?.status==="completed"', 'q.status!=="open"', "save.wanderer?.completed", "THREAD_ORDER", "arcanaClaimed", "f.listeners>0", "save.watcher?.boons"]) assert.ok(d.includes(want), want);
  assert.doesNotMatch(d, /save\.[a-zA-Z.?]+\s*=[^=]/, "it writes nothing");
});

test("pointers to the old tabs lead into the Quests page", () => {
  for (const f of ["game", "watcher-fight", "watcher-reopen", "far-array", "paths", "relic-hunter", "hunter-rules", "quest-run", "hidden-deeds-run"]) {
    const src = read(`../src/${f}.ts`);
    assert.doesNotMatch(src, /Journal → The Watcher|Journal's Listener page|\(Journal → Stories\)|Journal → The Listener|Journal → Deep expeditions/, f);
  }
  assert.match(read("../src/paths.ts"), /arcana: "\(Journal → Quests → Stories\)"/);
  assert.match(read("../src/far-array.ts"), /Choose a boon on the Listener's page \(Journal → Quests → Main arcs\)\./);
  assert.match(read("../src/relic-hunter.ts"), /Journal → Quests → Relic hunts · hold Pack to talk/);
  assert.match(read("../src/game.ts"), /detail: "Journal → Quests → Main arcs", kind: "discovery"/);
});

test("built on opening, never per frame; the styles keep the control system's rules", () => {
  const frame = main.slice(main.indexOf("function frame("), main.indexOf("function frame(") + 20000);
  assert.doesNotMatch(frame, /questBoard\(|renderQuests\(/);
  const at = css.indexOf("menus phase 3: the Quests page"); assert.ok(at > css.indexOf("menus phase 3: one control system"));
  const block = css.slice(at);
  assert.doesNotMatch(block, /min-height: (?:[0-3]?\d)px|animation|text-shadow|gradient/);
  assert.match(block, /\.quest-card > button \{ display: block; margin: 8px 0 0 auto; \}/, "the action at the card's right edge, on its own row");
  assert.match(main, /nav\.className="codex-tabs arc-subtabs quest-subtabs"/, "the sub-tabs in the control system's sideways tab style"); assert.match(main, /out\.append\(nav\);tabRowHints\(nav\);\n  const body=document\.createElement\("div"\);body\.className="quest-group"/);
});
