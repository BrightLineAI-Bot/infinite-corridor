// Menus phase 4, the menu hub (Tim, 2026-12-17): the pause menu becomes the hub (Resume, then Pack · Quests · Bestiary · World ·
// Build · Options), every section panel wears one header ("‹ Menu", the icon and name, the X) that with its tab row is one opaque
// sticky block, Back goes up one level, a section keeps its last tab and scroll, soft cues and short fades. Routing over the
// panels that were already there; no save change; the Proving Ground never shows any of it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MENU_HUB, hubSection, hubLines, journalSection, menuBackStep, QUEST_PAGE } from "../src/atlas-view.ts";

import { mainSource } from "./main-source.ts";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const main = mainSource(), html = read("../index.html"), css = read("../styles.css"), pgHtml = read("../proving-ground/index.html");
const fn = (name: string) => { const i = main.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return main.slice(i, main.indexOf("\n}\n", i) + 2); };
const line = (start: string) => { const i = main.indexOf(start); assert.ok(i >= 0, start); return main.slice(i, main.indexOf("\n", i)); };
const phase4 = css.slice(css.indexOf("menus phase 4: the menu hub"));
const pause = html.slice(html.indexOf('<dialog id="pausePanel"'), html.indexOf("</dialog>", html.indexOf('<dialog id="pausePanel"')));

// Menus phase 5 (deliberate edit): five tiles, no Bestiary (a World sub-tab now), "Build" back to "Arcanum", World routed to its
// last sub-tab (openWorld).
test("five tiles, in Tim's order, each routed to the panel it reuses", () => {
  assert.deepEqual(MENU_HUB.tiles.map(([id]) => id), ["pack", "quests", "world", "arcanum", "options"]);
  assert.deepEqual(MENU_HUB.tiles.map(([, label]) => label), ["Pack", "Quests", "World", "Arcanum", "Options"]);
  assert.deepEqual(MENU_HUB.routes, { pack: "pack", quests: "journal:quests", world: "world", arcanum: "arcanum", options: "options" });
  assert.equal(hubSection("world")?.[2], "pausedMap"); assert.equal(hubSection("bestiary"), null); assert.equal(hubSection("nope"), null);
  const open = fn("openSection");
  for (const want of ['openPackSection()', 'openJournal("quests")', "openWorld(sub)", "openArcanum()", "openOptions()"]) assert.ok(open.includes(want), want);
  assert.ok(Object.isFrozen(MENU_HUB) && Object.isFrozen(MENU_HUB.tiles) && Object.isFrozen(MENU_HUB.sounds));
});

test("the hub's markup: Resume first (advance), then five tiles with a drawn icon and a live line; no emoji", () => {
  assert.match(pause, /<button id="resume" class="ctl-go">Resume<\/button>\s*<nav id="menuHub" class="hub-tiles" aria-label="Menu">/);
  const tiles = [...pause.matchAll(/<button id="(\w+)" class="hub-tile" type="button" data-section="(\w+)"><svg class="hub-icon" viewBox="0 0 24 24" aria-hidden="true"[^>]*>[\s\S]*?<\/svg><span class="hub-name">([^<]+)<\/span><small class="hub-line" data-line="(\w+)"><\/small><\/button>/g)];
  assert.deepEqual(tiles.map((m) => [m[1], m[2], m[3], m[4]]), MENU_HUB.tiles.map(([id, label, button]) => [button, id, label, id]));
  assert.doesNotMatch(pause, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, "drawn icons, not emoji");
  for (const old of ['<button id="pausedMap">Atlas</button', '<button id="pausedJournal">Journal</button']) assert.ok(!html.includes(old), old);
  // wired once, by the table, and never per frame
  assert.match(main, /for\(const\[id,,button\]of MENU_HUB\.tiles\)\{const b=document\.getElementById\(button\);if\(b\)b\.onclick=\(\)=>openSection\(id\)\}/);
  assert.match(main, /\$\("#resume"\)\.onclick = resume;/);
});

test("the tiles' lines: counted as the hub opens, read plainly, never blank", () => {
  const l = hubLines({ carried: 14, marks: 18450, quests: 3, tracked: true, met: 46, place: "Ember Refuge", explored: 349, level: 41, free: 2, slot: 1, muted: false });
  assert.deepEqual(l, { pack: "14 pieces carried · 18,450 marks", quests: "3 quests · 1 tracked", world: "Ember Refuge · 349 sections · 46 creatures", arcanum: "Level 41 · 2 points to spend", options: "Journey 1 · sound on" });
  const one = hubLines({ carried: 1, quests: 1, met: 1, explored: 1, free: 1, muted: true });
  assert.equal(one.pack, "1 piece carried · 0 marks"); assert.equal(one.quests, "1 quest · none tracked");
  assert.equal(one.world, "1 section · 1 creature"); assert.equal(one.arcanum, "Level 1 · 1 point to spend"); assert.equal(one.options, "Journey 1 · sound off");
  const none = hubLines({});
  assert.equal(none.quests, "No quests yet"); assert.equal(none.world, "0 sections"); assert.equal(none.arcanum, "Level 1 · no points to spend");
  for (const v of Object.values(hubLines({ carried: NaN, marks: -4, level: "x" as any }))) assert.ok(typeof v === "string" && v.length > 0 && !/NaN|undefined|-/.test(v), v);
  // refreshHub runs only as the hub opens: every way the pause menu opens passes the one wrapped showModal
  assert.match(main, /\{const show=pausePanel\.showModal\.bind\(pausePanel\);pausePanel\.showModal=\(\)=>\{try\{refreshHub\(\)\}catch\(error\)\{noteError\(error\)\}show\(\);menuFade\(pausePanel\)\}\}/);
  assert.equal((main.match(/refreshHub\(\)/g) || []).length, 2, "its definition and its one call");
  const frame = main.slice(main.indexOf("function frame("), main.indexOf("function frame(") + 6000);
  assert.doesNotMatch(frame, /refreshHub|hubLines|menuFade|menuSound/, "nothing of the hub runs per frame");
  assert.match(fn("refreshHub"), /tryIt\(/, "each part guarded");
});

test("one header for every section panel, with its tab row one opaque sticky block", () => {
  for (const [dialog, section] of [["optionsPanel", "options"], ["journal", "quests"], ["atlas", "world"]]) {
    const d = html.slice(html.indexOf(`<dialog id="${dialog}"`), html.indexOf("</dialog>", html.indexOf(`<dialog id="${dialog}"`)));
    assert.match(d, new RegExp(`^<dialog id="${dialog}"[^>]*>\\s*<header class="section-head" data-section="${section}"><button class="section-back" type="button">‹ Menu</button><span class="section-icon" aria-hidden="true"></span><span class="section-title">`), dialog);
    assert.match(d, /<button id="\w+" class="close"[^>]*>×<\/button><\/header>/, `${dialog}: the X sits in the header`);
  }
  assert.match(html, /<h2 id="mapTitle">Atlas<\/h2>/, "the Atlas keeps its title, now the header's crumb");
  assert.match(html, /<nav id="optionsTabs" class="options-tabs section-tabs"/);
  // the Pack and Build build theirs into the panel's body (the panel also talks, trades and forges), with their own X
  assert.match(fn("sectionHeadEl"), /x=uiButton\("×",\(\)=>panel\.close\(\)\)/);
  assert.match(main, /body\.replaceChildren\(sectionHeadEl\("pack"\), packTabBar\(packTab\)\);/);
  assert.match(main, /body\.replaceChildren\(sectionHeadEl\('pack'\),packTabBar\('forge'\)\);/);
  assert.match(main, /body\.replaceChildren\(sectionHeadEl\('arcanum'\)\);/); // menus phase 5: the Arcanum by its own name
  assert.match(main, /nav\.className="codex-tabs world-tabs section-tabs";/); /* menus phase 5: World's row */ assert.match(main, /bar\.className='codex-tabs pack-tabs section-tabs';/); assert.match(main, /tabs=el\('div','codex-tabs arc-subtabs section-tabs'\)/);
  // the icon is the tile's own, cloned once per header
  assert.match(fn("fillSectionHead"), /\$\(`#menuHub \[data-section="\$\{section\}"\] \.hub-icon`\)/);
  // CSS: pinned, edge to edge, opaque, exactly as tall as the tab row's offset
  assert.match(phase4, /:root \{ --section-head-h: calc\(var\(--tap\) \+ 12px\);/);
  assert.match(phase4, /\.section-head \{ position: sticky; top: calc\(-1 \* var\(--pad\)\);[^}]*height: var\(--section-head-h\); margin: calc\(-1 \* var\(--pad\)\) calc\(-1 \* var\(--pad\)\) 0;[^}]*background-color: var\(--menu-sheet\);/);
  assert.match(phase4, /\.section-tabs \{ position: sticky; top: calc\(var\(--section-head-h\) - var\(--pad\) - 1px\);[^}]*margin: 0 calc\(-1 \* var\(--pad\)\) 10px; padding: 4px var\(--pad\) 0; background-color: var\(--menu-sheet\); backdrop-filter: none;/);
  assert.match(phase4, /\.section-head > \.close \{[^}]*width: var\(--tap\); height: var\(--tap\);/);
  assert.match(phase4, /#panel:has\(> #panelBody > \.section-head\) > #close \{ display: none; \}/);
  assert.doesNotMatch(phase4, /min-height: (?:[0-3]?\d)px|animation|text-shadow|drop-shadow|gradient/, "quiet: no small targets, no glow");
});

test("the Journal's header names the section its page belongs to", () => {
  assert.equal(journalSection("quests"), "quests"); assert.equal(journalSection("quests:done"), "quests"); assert.equal(journalSection("gate"), "quests");
  // menus phase 5 (deliberate edit): the Bestiary is World's, so every other page is World's
  for (const m of ["creatures", "chronicle", "places", "features", "rules", "glossary", "tome", "taught", "howto:x", "world:bestiary", "", undefined]) assert.equal(journalSection(m as any), "world", String(m));
  assert.ok(QUEST_PAGE.tabs.length > 0);
  assert.match(main, /if\(quest\)\{markSection\(journal,section,"quests"\);fillSectionHead\(head,section,""\);/);
  assert.match(main, /fillSectionHead\(head,section,label\);/, "a World page's crumb is its sub-tab");
});

test("Back goes up one level; the X always closes to the game", () => {
  assert.equal(menuBackStep({ compass: true, viewer: true, sub: true, section: true, hub: true }), "compass");
  assert.equal(menuBackStep({ viewer: true, sub: true, section: true }), "viewer");
  assert.equal(menuBackStep({ sub: true, section: true }), "sub");
  assert.equal(menuBackStep({ section: true, hub: false }), "hub");
  assert.equal(menuBackStep({ hub: true }), "game");
  assert.equal(menuBackStep({}), "pause");
  const back = fn("backPressed");
  assert.match(back, /if\(closeCompassMenu\(\)\)return;/); assert.match(back, /if\(viewer\?\.open\)\{viewer\.close\(\);return\}/);
  assert.match(back, /const step=menuBackStep\(\{sub:!!sub,section:open\.length>0,hub:pausePanel\.open\}\);/);
  assert.match(back, /if\(step==="sub"\)\{menuSound\("close"\);sub\(\);return\}/); assert.match(back, /if\(step==="hub"\)\{toHub\(\);return\}/); assert.match(back, /if\(step==="game"\)\{menuSound\("close"\);resume\(\);return\}/);
  // sub-views: a how-to page → the compendium → the Tome; salvage picking → the Gear
  const sub = fn("menuSubView");
  assert.match(sub, /journalMode==="taught"\)return\(\)=>openJournal\("tome"\)/); assert.match(sub, /journalMode\.startsWith\("howto:"\)\)return\(\)=>openJournal\("taught"\)/); assert.match(sub, /gearPick=null;openPack\("gear"\)/);
  // ‹ Menu is the same step up; the X closes the panel, and a panel opened over play resumes as it closes
  assert.match(fn("toHub"), /overlayPause=false;for\(const d of open\)d\.close\(\);pause\(true\)/);
  for (const id of ["optionsClose", "journalClose", "mapClose"]) assert.match(main, new RegExp(`\\$\\("#${id}"\\)\\.onclick = \\(\\) => \\w+\\.close\\(\\);`), id);
  assert.match(main, /if \(overlayPause\) resume\(\);\s*else pausePanel\.showModal\(\)/);
  // Escape and the phone's Back reach backPressed from every panel
  assert.match(main, /for\(const d of \[panel,atlas,journal,optionsPanel,pausePanel,\$\("#creatureViewer"\)\]\)d\?\.addEventListener\("cancel",\(event\)=>\{event\.preventDefault\(\);backPressed\(\)\}\)/);
});

test("the HUD's Pack, Map and Journal open their sections; the Pack opens on Gear and drops the Arcanum", () => {
  assert.match(main, /if \(input\.consume\("map"\)\) openSection\("world", "atlas"\);/); // menus phase 5: Map always opens the Atlas
  assert.match(main, /if \(input\.consume\("journal"\)\) openSection\("quests"\);/);
  assert.match(main, /if \(input\.consume\("menu"\)\) openSection\("pack"\);/);
  assert.match(main, /\$\("#optionsButton"\)\.onclick = \(\) => openSection\("options"\);/);
  assert.match(main, /const PACK_TABS=\[\['gear','Gear'\],\['wardrobe','Wardrobe'\],\['forge','Forge'\],\['supplies','Supplies'\]\];/); // menus phase 6: the Wayfarer moved to the Arcanum
  assert.match(main, /let packTab=PACK_TABS\.some\(\(\[id\]\)=>id===menuTabs\.pack&&id!=='forge'\)\?menuTabs\.pack:'gear';/);
  assert.match(fn("openPackSection"), /menuTabs\.pack==='forge'\?openForge\(\):openPack\(packTab\)/);
  assert.ok(!main.includes("uiButton('Open Arcanum'"), "menus phase 6: the Wayfarer tab and its door to the Arcanum left the Pack; the Wayfarer is the Arcanum's first tab");
  assert.match(main, /const ARCANUM_OPEN=\{wayfarer:\(\)=>openWayfarer\(\),constellation:\(\)=>openSkills\(\),board:\(\)=>openBoard\(\),glyphs:\(\)=>openGlyphs\(\),echoes:\(\)=>openEchoes\(\),lattice:\(\)=>openLattice\(\),paths:\(\)=>openPaths\(\),howto:\(\)=>openHowtos\(\)\};/);
  // the first free point's dot follows the Arcanum to its tile
  assert.match(main, /hudSet\(pausedArcanumButton,"class:has-dot",packDot\(save,mode\)\);/);
  assert.match(phase4, /\.hub-tile\.has-dot::after \{/);
  // the words that pointed at "Pack → Arcanum" (then "Menu → Build") now point at the Arcanum's tile
  for (const f of ["../src/progression.ts", "../src/paths.ts"]) { const t = read(f); assert.ok(!t.includes("Pack → Arcanum") && !t.includes("Menu → Build"), f); assert.ok(t.includes("Menu → Arcanum"), f); }
});

test("a section keeps its tab on this device and its scroll for the session, both bounded", () => {
  assert.match(main, /const MENU_TAB_KEY="corridor-menu-tabs";/);
  assert.match(main, /const menuTabs=\(\(\)=>\{try\{const v=JSON\.parse\(localStorage\.getItem\(MENU_TAB_KEY\)\|\|"\{\}"\);/);
  assert.match(fn("rememberMenuTab"), /try\{localStorage\.setItem\(MENU_TAB_KEY,JSON\.stringify\(menuTabs\)\)\}catch\{\}/);
  for (const [where, section] of [["packTabBar", "pack"], ["arcanumShell", "arcanum"]]) assert.match(fn(where), new RegExp(`markSection\\(panel,'${section}',\\w+\\);rememberMenuTab\\('${section}',\\w+\\);`), where);
  assert.match(main, /markSection\(optionsPanel,"options",category\);rememberMenuTab\("options",category\);/);
  assert.match(main, /let optionCategory=optionCategories\.includes\(menuTabs\.options\)\?menuTabs\.options:"Journeys";/);
  // scroll: kept as a section closes (a closed dialog reads 0) or changes tab, restored as it opens; one number per section tab
  assert.match(main, /for\(const d of sectionDialogs\)\{const close=d\.close\.bind\(d\);d\.close=\(value\)=>\{keepSectionScroll\(d\);close\(value\)\}\}/);
  assert.match(fn("keepSectionScroll"), /menuScroll\.set\(menuKey\(menuAt\),d\.scrollTop\)/);
  assert.match(fn("openSection"), /restoreSectionScroll\(\);menuFade\(menuAt\?\.dialog\)/);
  // never the save
  for (const f of ["../src/types.ts", "../src/persistence.ts"]) assert.doesNotMatch(read(f), /menuTabs|corridor-menu-tabs/, f);
});

test("fades and cues: short, quiet, on the Effects volume, none in Safe mode or under Reduce motion", () => {
  assert.ok(MENU_HUB.fadeMs >= 120 && MENU_HUB.fadeMs <= 160);
  const fade = fn("menuFade");
  assert.match(fade, /if\(!el\|\|menuStill\(\)\|\|typeof el\.animate!=="function"\)return;/);
  assert.match(fade, /n\.animate\(MENU_FADE,\{duration:MENU_HUB\.fadeMs,easing:"ease-out"\}\)/);
  assert.match(fade, /if\(r\.top>box\.bottom\)break;/, "only the children on screen");
  assert.match(main, /const menuStill=\(\)=>!!\(settings\.reduceMotion\|\|settings\.safeMode\|\|globalThis\.matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)\.matches\);/);
  assert.deepEqual(Object.keys(MENU_HUB.sounds), ["tick", "confirm", "close"]);
  for (const [kind, notes] of Object.entries(MENU_HUB.sounds)) for (const [hz, at, len, wave, peak, to] of notes as any) {
    assert.ok(hz > 60 && hz < 4000 && at >= 0 && len > 0 && len <= .2 && ["sine", "triangle"].includes(wave) && peak > 0 && peak <= .08 && to >= 0, kind);
  }
  const snd = fn("menuSound");
  assert.match(snd, /level=Number\(settings\.effectsVolume\?\?1\);if\(!notes\|\|!audio\|\|!audioGain\|\|muted\|\|settings\.safeMode\|\|!\(level>0\)\)return;/);
  assert.match(snd, /g\.gain\.exponentialRampToValueAtTime\(peak\*level,/); assert.match(snd, /o\.connect\(g\)\.connect\(audioGain\)/);
  // a tab ticks, the X and Resume close, an advance button confirms; a tile confirms; menus phase 7: ‹ Menu and Back close, a jump ticks
  assert.match(main, /if\(b\.closest\("\.codex-tabs,\.options-tabs"\)\)\{if\(b\.closest\("\.section-tabs"\)\)keepSectionScroll\(d\);menuSound\("tick"\)\}else if\(b\.closest\("\.quest-jumps,\.bestiary-chips,\.key-jump"\)\)menuSound\("tick"\);else if\(b\.matches\("\.close,#resume,\.menu-back"\)\)menuSound\("close"\);else if\(b\.matches\("\.ctl-go,\[data-cue=\\"confirm\\"\]"\)\)menuSound\("confirm"\)/);
  assert.match(fn("openSection"), /menuSound\("confirm"\)/); assert.match(fn("toHub"), /^function toHub\(\)\{menuSound\("close"\);/);
});

test("the Proving Ground never shows the hub; its markup and its own entry points are unchanged", () => {
  assert.match(css, /body\.proving-ground #hud,body\.proving-ground dialog,body\.proving-ground #eventBanner\{display:none!important\}/);
  assert.match(css, /body\.proving-ground #actions \.utility-buttons,body\.proving-ground #actions #fieldMenuToggle\{display:none\}/);
  assert.match(read("../src/proving-ground.ts"), /document\.querySelectorAll\("#hud, dialog, #eventBanner, \.story-scene"\)\.forEach\(element=>element\.hidden=true\);/);
  for (const f of ["../src/proving-ground.ts", "../src/proving-ground-mobile.ts"]) assert.doesNotMatch(read(f), /menuHub|hub-tile|openSection|section-head/, f);
  // the laboratory page keeps its own copy of the old dialogs (hidden there), untouched by the hub
  assert.match(pgHtml, /<button id="resume">Resume<\/button><button id="pausedMap">Atlas<\/button/);
  assert.doesNotMatch(pgHtml, /hub-tile|section-head/);
  assert.match(pgHtml, /const entry = "\.\.\/src\/proving-ground-mobile\.js";/);
});
