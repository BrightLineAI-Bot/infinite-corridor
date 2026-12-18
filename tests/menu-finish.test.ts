// Menus phase 7, the finishing pass (Tim, 2026-12-17): "new" dots and their save record (save.menuSeen, additive at schema 14),
// searches on the long lists, gear compare chips that show only the change, empty states, one cue per kind, and the Options tab
// row's fade measured once the panel shows.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { freshSave, migrateSave } from "../src/types.ts";
import { MENU_SEEN, ensureMenuSeen, menuNew, markMenuSeen, menuSeenRecords, gearHeld, gearSeenKey, questSeenKey, storySeenKey, gearCompare } from "../src/atlas-view.ts";
import { compareItemStats } from "../src/items.ts";
import { mainSource } from "./main-source.ts";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const main = mainSource();
const fn = (name: string) => { const i = main.search(new RegExp(`(?:export )?(?:async )?function ${name}\\(`)); assert.ok(i >= 0, name); const j = main.indexOf("\n}", i); return main.slice(i, j + 2); };
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
// A journey from before this record: the fresh base's record removed, some of everything it counts.
function oldJourney() {
  const s: any = freshSave(); s.seed = "MENU-SEEN-7"; delete s.menuSeen;
  s.codex.creatures = { ashling: true, glassMite: true, coilStalker: true };
  s.codex.foundry = { "fx-1": { name: "Lattice Hound", role: "skirmisher", modules: ["bite"], defeated: true } };
  s.echoes.owned = { riftLynx: true, sunderjaw: true };
  s.inventory = [{ id: "primary-1234", name: "Verge Cleaver", slot: "primary", power: 20, basePower: 20, upgradeRank: 0, property: "impact" }, { id: "charm-77", name: "Quiet Compass", slot: "charm", power: 8, basePower: 8, upgradeRank: 0, property: "discovery" }];
  return s;
}

test("save.menuSeen: a journey that never had it is seeded as all seen, so no dot lights at once", () => {
  const raw = oldJourney(), s: any = migrateSave(clone(raw));
  assert.equal(s.version, 14, "schema stays 14");
  const m = s.menuSeen, r = menuSeenRecords(s);
  assert.equal(m.v, MENU_SEEN.version);
  for (const k of MENU_SEEN.counts) { assert.equal(m[k], r[k].length, k); assert.deepEqual(menuNew(s, k), [], k); }
  assert.equal(m.creatures, 5, "the stored journey's own count, not the fresh base's (the Bestiary's lore, deliberate edit: its two Echoes held mark their creatures met, story.ts ensureCodexResearch)"); assert.equal(m.echoes, 2); assert.equal(m.foundry, 1);
  assert.deepEqual(menuNew(s, "gear"), [], "every piece held counts as seen");
  assert.ok(gearHeld(s).every((k) => m.gear.includes(k)));
  assert.equal(m.quests, null, "the quest rows are taken as seen the first time the Quests page is worked out (menu-journal.ts questNews)");
});

test("save.menuSeen: fresh journeys start with it; a stored record is kept, normalised, capped, and its unknown fields kept", () => {
  const f: any = freshSave();
  assert.equal(f.menuSeen.v, 1); assert.equal(f.menuSeen.quests, null); assert.equal(f.menuSeen.glyphs, menuSeenRecords(f).glyphs.length, "the three starter glyphs are seen");
  const raw: any = oldJourney();
  raw.menuSeen = { v: 1, creatures: 1, foundry: "x", echoes: -4, glyphs: 2.7, gear: [...Array.from({ length: 140 }, (_, i) => `g${i}`), 5, null, "g139"], quests: [...Array.from({ length: 200 }, (_, i) => `q${i}`)], later: { kept: true } };
  const s: any = migrateSave(clone(raw)), m = s.menuSeen;
  assert.equal(m.creatures, 1, "a stored count is kept: the two creatures met since are new"); assert.deepEqual(menuNew(s, "creatures"), ["glassMite", "coilStalker", "riftLynx", "sunderjaw"]); // deliberate edit: the Echoes held mark their creatures met
  assert.equal(m.foundry, 0); assert.equal(m.echoes, 0); assert.equal(m.glyphs, 2);
  assert.equal(m.gear.length, MENU_SEEN.gearCap, "gear capped"); assert.equal(m.gear.at(-1), "g139", "the newest kept"); assert.ok(m.gear.every((k: unknown) => typeof k === "string"));
  assert.equal(m.quests.length, MENU_SEEN.questCap, "quest keys capped"); assert.equal(m.quests[0], `q${200 - MENU_SEEN.questCap}`, "the oldest dropped first");
  assert.deepEqual(m.later, { kept: true }, "unknown fields kept");
  assert.ok(JSON.stringify(migrateSave(clone(oldJourney())).menuSeen).length < 400, "small");
});

test("save.menuSeen exact resume: a saved record comes back byte for byte, and migrating twice changes nothing", () => {
  const s: any = migrateSave(clone(oldJourney()));
  s.codex.creatures.veilMoth = true; s.echoes.owned.listener = true;
  s.inventory.push({ id: "armor-999", name: "Kiln Mantle", slot: "armor", power: 10, basePower: 10, upgradeRank: 0 });
  markMenuSeen(s, "creatures"); markMenuSeen(s, "quests", ["a1", "b2"]);
  const stored = JSON.stringify(s.menuSeen), back: any = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(JSON.stringify(back.menuSeen), stored, "exact resume");
  assert.equal(JSON.stringify(migrateSave(JSON.parse(JSON.stringify(back))).menuSeen), stored, "idempotent");
  assert.deepEqual(menuNew(back, "echoes"), ["listener"], "what was unseen when saved is still new after the load");
  assert.deepEqual(menuNew(back, "gear"), [gearSeenKey({ id: "armor-999" })]);
  assert.deepEqual(menuNew(back, "creatures"), ["listener"], "deliberate edit (the Bestiary's lore): the Listener's Echo, held since, marks it met, and it is new");
});

test("new and seen: a viewed kind clears; gear is held pieces only; quest rows by key; nothing changes when nothing is new", () => {
  const s: any = migrateSave(clone(oldJourney()));
  for (const k of [...MENU_SEEN.counts, "gear"]) assert.equal(markMenuSeen(s, k), false, `${k}: nothing new, no write`);
  s.glyphCodex.glyphs.pierce = true; assert.deepEqual(menuNew(s, "glyphs"), ["pierce"]); assert.equal(markMenuSeen(s, "glyphs"), true); assert.deepEqual(menuNew(s, "glyphs"), []);
  s.codex.foundry["fx-2"] = { name: "Brass Heron" }; assert.deepEqual(menuNew(s, "foundry"), ["fx-2"]);
  const drop = { id: "secondary-42", name: "Lumen Spindle", slot: "secondary", power: 4 };
  s.inventory.push(drop); assert.deepEqual(menuNew(s, "gear"), [gearSeenKey(drop)]);
  s.sling = [s.inventory.shift()]; assert.deepEqual(menuNew(s, "gear"), [gearSeenKey(drop)], "a piece moved to the sling is not new again");
  assert.equal(markMenuSeen(s, "gear"), true); assert.deepEqual(menuNew(s, "gear"), []);
  s.inventory.push(s.sling.pop()); assert.deepEqual(menuNew(s, "gear"), [], "nor when it comes back");
  assert.deepEqual(menuNew(s, "quests", ["k1"]), [], "no quest dot before the page has been seeded");
  assert.equal(markMenuSeen(s, "quests", ["k1", "k2"]), true); assert.deepEqual(menuNew(s, "quests", ["k1", "k3"]), ["k3"]);
  assert.equal(markMenuSeen(s, "quests", ["k2"]), false);
  for (let i = 0; i < 400; i++) s.inventory.push({ id: `p-${i}`, name: "Spare", slot: "primary", power: 1 });
  markMenuSeen(s, "gear"); assert.equal(s.menuSeen.gear.length, MENU_SEEN.gearCap, "bounded however much is held");
  const bare: any = {}; assert.equal(markMenuSeen(bare, "creatures"), false); assert.equal(bare.menuSeen.v, 1, "a save without the record gets one before it is marked");
});

test("quest keys: a count ticking is not a new step; a new instruction or a new quest is", () => {
  const a = questSeenKey({ kind: "errand", title: "Old Quillon's errand", detail: "Defeat creatures: 1/5." });
  assert.equal(a, questSeenKey({ kind: "errand", title: "Old Quillon's errand", detail: "Defeat creatures: 4/5." }));
  assert.equal(questSeenKey({ kind: "listener", title: "The Listener", detail: "A Listener waits at its Mouth: 12, -40. Gate 3: 1/5 pieces." }), questSeenKey({ kind: "listener", title: "The Listener", detail: "A Listener waits at its Mouth: 9, 2. Gate 3: 4/5 pieces." }));
  assert.notEqual(a, questSeenKey({ kind: "errand", title: "Old Quillon's errand", detail: "Done. Find Quillon on the road to collect your pay." }));
  assert.notEqual(a, questSeenKey({ kind: "quest", title: "Five Hearts of Clay", detail: "Defeat creatures: 1/5." }));
  assert.notEqual(storySeenKey("The Seven Bells", 4), storySeenKey("The Seven Bells", 5), "a bell rung is a new story step");
  assert.match(a, /^[0-9a-z]{1,7}$/, "a short key");
});

test("gear compare chips: only the change, signed, green up and red down; a 0% change and zero stats hidden", () => {
  const worn = { id: "w", name: "Verge Cleaver", slot: "primary", power: 50, basePower: 50, upgradeRank: 0, property: "impact", affixes: [{ id: "attack", value: 5 }, { id: "reach", value: 0.16 }] };
  const next = { ...worn, id: "n", power: 56, basePower: 56, affixes: [{ id: "attack", value: 3 }, { id: "reach", value: 0.20 }] };
  const { shown, rest } = gearCompare(compareItemStats(next, worn));
  const by = Object.fromEntries(shown.map((c) => [c.id, c]));
  assert.equal(by.power.text, "+6 Power"); assert.equal(by.power.tone, "up");
  assert.equal(by.attack.text, "\u22122 Attack"); assert.equal(by.attack.tone, "down");
  assert.equal(by.reach.text, "+4% Reach");
  assert.ok(rest.every((c) => c.tone === "same" && !/ 0%?$/.test(c.text)), "unchanged stats wait behind +N more, and none of them is zero");
  const tiny = { ...worn, id: "t", affixes: [{ id: "attack", value: 5 }, { id: "reach", value: 0.162 }] };
  assert.ok(!gearCompare(compareItemStats(tiny, worn)).shown.some((c) => c.id === "reach"), "a change that rounds to 0% is not shown");
  const empty = gearCompare(compareItemStats(next, null));
  assert.ok(empty.shown.length > 0 && empty.shown.every((c) => c.tone === "up" && c.text.startsWith("+")), "into an empty slot everything is a gain");
  assert.match(fn("compareChips"), /const\{shown,rest\}=gearCompare\(stats\);/);
});

test("the dots: worked out as the hub or a tab opens, never per frame; each page marks what it shows as seen", () => {
  const hub = fn("refreshHub");
  assert.match(hub, /menuNew\(save,"gear"\)/); assert.match(hub, /questNews\(f\.board\)/); assert.match(hub, /menuNew\(save,"creatures"\)\.length\+menuNew\(save,"foundry"\)\.length/); assert.match(hub, /menuNew\(save,"echoes"\)\.length\+menuNew\(save,"glyphs"\)\.length/);
  assert.match(hub, /newMark\(b,!!fresh\[id\],"has-new"\)/, "the tile's dot is its own class: the Progression dots (has-dot) keep theirs");
  const frame = fn("frame"); assert.doesNotMatch(frame, /menuNew|markMenuSeen|seenNow|questNews|refreshHub/);
  assert.match(fn("packTabBar"), /else if\(id==='gear'\)newMark\(b,newGear\)/);
  assert.match(fn("openPack"), /gearFresh = new Set\(menuNew\(save, "gear"\)\); seenNow\("gear"\);/);
  assert.match(fn("renderQuests"), /else newMark\(b,news\[id\]>0\)/); assert.match(fn("renderQuests"), /if\(keys\[tab\]\)seenNow\("quests",keys\[tab\]\)/);
  assert.match(fn("questNews"), /if\(!Array\.isArray\(save\.menuSeen\?\.quests\)\)seenNow\("quests",Object\.values\(keys\)\.flat\(\)\)/, "the first look takes everything as seen");
  assert.match(fn("worldTabBar"), /else if\(id==="bestiary"\)newMark\(b,met\)/); assert.match(fn("renderBestiary"), /seenNow\("creatures"\);seenNow\("foundry"\);/);
  assert.match(fn("openEchoes"), /seenNow\('echoes'\)/); assert.match(fn("openGlyphs"), /seenNow\('glyphs'\)/);
  assert.match(fn("seenNow"), /if\(markMenuSeen\(save,kind,keys\)\)persistSoon\?\.\(\)/, "a change is saved with the next autosave, never at once");
  const css = read("../styles.css"); assert.match(css, /\.hub-tile\.has-new::after \{[^}]*border-radius: 50%; background: #f0c86a; \}/); assert.match(css, /\.new-dot \{[^}]*width: 7px; height: 7px;/);
});

test("searches on the long lists, jump chips, empty states", () => {
  for (const [where, key] of [["renderQuests", "stories"], ["renderTome", "tome"], ["renderTaught", "taught"], ["renderMapKey", "key"], ["openEchoes", "echoes"]]) assert.ok(fn(where).includes(`listSearch(${where === "openEchoes" ? "'echoes'" : `"${key}"`}`), where);
  assert.match(main, /listSearch\("gear", list,/);
  assert.match(fn("listSearch"), /r\.hidden=!hit/, "rows are only hidden, never rebuilt");
  assert.match(fn("openPack"), /const shownItems = \(\) => \[\.\.\.list\.querySelectorAll\("\.inventory-card:not\(\[hidden\]\)"\)\]/, "Select all takes only what the search leaves shown");
  assert.match(fn("openPack"), /if \(gearPick\) find\.querySelector\("input"\)\.disabled = true;/);
  assert.match(fn("openPack"), /Nothing carried\. What you find, win or buy is carried here/); assert.match(fn("openPack"), /Nothing carried matches these choices\./);
  assert.match(fn("openEchoes"), /None held yet\./);
  assert.match(read("../styles.css"), /\.searchable \[hidden\], \.list-search \[hidden\] \{ display: none !important; \}/);
  assert.match(read("../styles.css"), /dialog \.list-jumps > button \{ min-height: var\(--tap\);/, "jump chips are 44 px");
});

test("one cue per kind: a tab or a jump ticks, a way back closes, an advance confirms; never twice", () => {
  assert.match(main, /else if\(b\.closest\("\.quest-jumps,\.bestiary-chips,\.key-jump"\)\)menuSound\("tick"\);else if\(b\.matches\("\.close,#resume,\.menu-back"\)\)menuSound\("close"\);else if\(b\.matches\("\.ctl-go,\[data-cue=\\"confirm\\"\]"\)\)menuSound\("confirm"\)/);
  assert.match(fn("toHub"), /^function toHub\(\)\{menuSound\("close"\);/);
  assert.doesNotMatch(fn("arcanumShell"), /menuSound/, "the Arcanum's tabs tick from the one listener only");
  assert.doesNotMatch(read("../src/menu-journal.ts"), /menuSound\("/, "the Journal's buttons take their cue from their class");
  assert.match(fn("renderTaught"), /className:"menu-back"/); assert.match(fn("renderCreaturePage"), /back\.className="bestiary-back menu-back"/);
  assert.doesNotMatch(main, /addEventListener\("scroll"[^\n]*menuSound/, "nothing on scroll");
});

test("Options: the tab row's edge fade is measured again once the panel shows", () => {
  assert.match(fn("openOptions"), /if\(!optionsPanel\.open\)optionsPanel\.showModal\(\);tabRowHints\(\$\("#optionsTabs"\)\)\}/);
});

test("the Proving Ground never loads the menus, so it never writes the record", () => {
  for (const f of ["../src/proving-ground-mobile.ts", "../src/proving-ground.ts"]) { let src = ""; try { src = read(f); } catch { continue; } assert.doesNotMatch(src, /from "\.\/menu-|from "\.\/main\.ts"/, f); assert.doesNotMatch(src, /markMenuSeen|seenNow/, f); }
});
