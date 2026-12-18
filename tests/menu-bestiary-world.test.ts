// Menus phase 5, World and its Bestiary (Tim, 2026-12-17): the hub is Resume plus five tiles (no Bestiary tile; "Build" is the
// Arcanum again); World is one section with one sideways row of sub-tabs (Atlas · Bestiary · Regions & places · Chronicle · Lore ·
// Map key), the same row in the Atlas and on the other pages; the Bestiary lists every creature met (never one unmet) grouped by
// family, filtered by chips and a search, with a creature's own page as a sub-view; the Atlas folds its pan arrows and legend; the
// Threat Sigil lives in Options → Challenge; Buy, Equip and Strengthen share one width. No gameplay or save change.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MENU_HUB, hubLines, WORLD_PAGE, worldModeOf, worldTabPick, journalSection, questModeOf, BESTIARY, bestiaryFamily, bestiaryKills, bestiaryRow, bestiaryLine, bestiaryKillLine, bestiaryCounts, bestiaryKeeps, bestiaryGroups, portraitCrop } from "../src/atlas-view.ts";
import { MONSTER_PACK, PACK_KINDS } from "../src/monster-pack.ts";
import { ECHOES } from "../src/echoes.ts";
import { freshSave } from "../src/types.ts";

import { mainSource } from "./main-source.ts";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const main = mainSource(), html = read("../index.html"), css = read("../styles.css"), pgHtml = read("../proving-ground/index.html");
const fn = (name: string) => { const i = main.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return main.slice(i, main.indexOf("\n}\n", i) + 2); };
const phase5 = css.slice(css.indexOf("menus phase 5: World and its Bestiary"));

test("the hub: Resume plus five tiles, two to a row with Options across the bottom; no Bestiary tile; the Arcanum by name", () => {
  assert.deepEqual(MENU_HUB.tiles.map(([id, label]) => `${id}:${label}`), ["pack:Pack", "quests:Quests", "world:World", "arcanum:Arcanum", "options:Options"]);
  assert.ok(!html.includes("pausedBestiary") && !html.includes("pausedBuild") && !main.includes("pausedBuild"), "the Bestiary and Build tiles are gone");
  assert.match(html, /<button id="pausedArcanum" class="hub-tile" type="button" data-section="arcanum">[\s\S]*?<span class="hub-name">Arcanum<\/span><small class="hub-line" data-line="arcanum"><\/small><\/button>/);
  assert.match(phase5, /\.hub-tile\[data-section="options"\] \{ grid-column: 1 \/ -1; \}/);
  assert.doesNotMatch(css, /\.hub-tiles \{ grid-template-columns: repeat\(3/, "two to a row everywhere");
  assert.equal(hubLines({ place: "Ember Refuge", explored: 349, met: 46 }).world, "Ember Refuge · 349 sections · 46 creatures");
  assert.equal(hubLines({ explored: 3 }).world, "3 sections", "no creatures yet: no count");
  for (const word of ["sectionHeadEl('build'", "rememberMenuTab('build'", "openBuild", "BUILD_OPEN", "Open Build", "Menu → Build"]) assert.ok(!main.includes(word), word);
  for (const f of ["../src/progression.ts", "../src/paths.ts"]) assert.ok(!read(f).includes("Menu → Build") && read(f).includes("Menu → Arcanum"), f);
  assert.match(main, /uiButton\('Increase',\(\)=>\{game\.allocate\(stat\)/, "menus phase 6: the Wayfarer's attributes are raised in the Arcanum (the Pack's door to it went with its Wayfarer tab)");
  assert.match(fn("openArcanum"), /ARCANUM_OPEN\[menuTabs\.arcanum\]\|\|ARCANUM_OPEN\[menuTabs\.build\]/, "a tab remembered under phase 4's name still opens");
});

test("World: one row of sub-tabs, the same in the Atlas and on its pages; the last sub-tab per device; Map opens the Atlas", () => {
  assert.deepEqual(WORLD_PAGE.tabs.map(([, l]) => l), ["Atlas", "Bestiary", "Regions & places", "Chronicle", "Lore", "Map key"]);
  assert.equal(worldTabPick(undefined, undefined), "atlas"); assert.equal(worldTabPick(undefined, "lore"), "lore"); assert.equal(worldTabPick("key", "lore"), "key"); assert.equal(worldTabPick("nope", "gone"), "atlas");
  assert.match(fn("worldTabBar"), /nav\.className="codex-tabs world-tabs section-tabs";nav\.setAttribute\("aria-label","World"\);/);
  assert.match(fn("worldTabBar"), /for\(const\[id,label\]of WORLD_PAGE\.tabs\)\{const b=uiButton\(label,\(\)=>openWorld\(id\)\)/);
  assert.match(fn("openWorld"), /const tab=worldTabPick\(sub,menuTabs\.world\);return tab==="atlas"\?openMap\(\):openJournal\(`world:\$\{tab\}`\)/);
  assert.match(html, /<nav id="atlasWorldTabs" class="codex-tabs world-tabs section-tabs" aria-label="World"><\/nav>/);
  const map = fn("openMap");
  assert.match(map, /if \(journal\.open\) journal\.close\(\);/); assert.match(map, /rememberMenuTab\("world", "atlas"\);/);
  assert.match(map, /const row = worldTabBar\("atlas"\); row\.id = "atlasWorldTabs"; \$\("#atlasWorldTabs"\)\?\.replaceWith\(row\);/);
  assert.match(main, /if \(input\.consume\("map"\)\) openSection\("world", "atlas"\);/);
  assert.match(main, /if \(input\.consume\("journal"\)\) openSection\("quests"\);/, "the HUD's Journal opens Quests");
  assert.match(phase5, /#atlas > \.world-tabs\.section-tabs \{ position: sticky;/);
});

test("every old Journal id still routes: Quests' to the Quests page, the rest to World's pages", () => {
  const want: Record<string, any> = { chronicle: { sub: "chronicle" }, creatures: { sub: "bestiary" }, places: { sub: "regions", focus: "people" }, features: { sub: "regions", focus: "features" }, rules: { sub: "key" }, glossary: { sub: "key", focus: "glossary" }, tome: { sub: "lore" }, taught: { sub: "lore", view: "taught" } };
  for (const [id, w] of Object.entries(want)) { assert.deepEqual(worldModeOf(id), w, id); assert.equal(questModeOf(id), null, id); assert.equal(journalSection(id), "world", id); }
  assert.deepEqual(worldModeOf("howto:ember-ring"), { sub: "lore", view: "howto", howto: "ember-ring" });
  assert.deepEqual(worldModeOf("world:bestiary"), { sub: "bestiary" }); assert.deepEqual(worldModeOf("world:bestiary:crimsonTyrant"), { sub: "bestiary", creature: "crimsonTyrant" });
  assert.deepEqual(worldModeOf("world:bestiary:foundry:fx-1"), { sub: "bestiary", creature: "foundry:fx-1" });
  assert.deepEqual(worldModeOf("world:lore:theatre"), { sub: "lore", focus: "theatre" }); assert.deepEqual(worldModeOf("world:nowhere"), { sub: "atlas" });
  for (const q of ["quests", "quests:done", "arcana", "gate", "watcher", "dungeons", "relics"]) { assert.ok(questModeOf(q), q); assert.equal(journalSection(q), "quests", q); }
  assert.equal(worldModeOf("unknown"), null);
  const open = fn("openJournal");
  assert.match(open, /const quest=questModeOf\(mode\),world=quest\?null:\(worldModeOf\(mode\)\|\|\{sub:"chronicle"\}\);/, "an unknown id is the Chronicle, as before");
  assert.match(open, /if\(world\?\.sub==="atlas"\)return openMap\(\);/); assert.match(open, /if \(atlas\.open\) atlas\.close\(\);/);
  for (const page of ["renderCreaturePage(out,world.creature)", "renderBestiary(out)", "renderRegions(out)", "renderMapKey(out)", "renderTaught(out)", "renderHowTo(out,world.howto)", "renderLore(out)", "renderChronicle(out)"]) assert.ok(open.includes(page), page);
  // the sub-views step back one level: a creature's page to the list, a how-to page to the compendium, the compendium to Lore
  const sub = fn("menuSubView");
  assert.match(sub, /if\(journal\.open&&worldModeOf\(journalMode\)\?\.creature\)return\(\)=>bestiaryBack\(\);/);
  assert.match(fn("bestiaryBack"), /openJournal\("world:bestiary"\);journal\.scrollTop=bestiaryView\.scroll/);
});

test("pointers name the new places", () => {
  assert.match(read("../src/travelers.ts"), /A fragment is remembered \(World → Lore\)\./); assert.doesNotMatch(read("../src/travelers.ts"), /\(Reciter's Tome\)/);
  assert.match(read("../src/scenes.ts"), /Its scene can be replayed from World → Chronicle\./);
  assert.match(main, /The how-to pages under World → Lore stay readable either way\./);
});

test("the Bestiary's families: world beasts and bosses first, every Monster Pack kind placed, unmet never listed", () => {
  assert.equal(BESTIARY.families[0][1], "World beasts & bosses");
  for (const id of ["crimsonTyrant", "questingBeast", "listener", "mountainTurtle", "kingCobra", "machineQueen"]) assert.equal(bestiaryFamily(id, MONSTER_PACK[id]), "world", id);
  assert.equal(bestiaryFamily("riftLynx", MONSTER_PACK.riftLynx), "beast"); assert.equal(bestiaryFamily("lumenWraith", MONSTER_PACK.lumenWraith), "spirit");
  assert.equal(bestiaryFamily("ashling", null), "corridor"); assert.equal(bestiaryFamily("greywhale", null), "sea"); assert.equal(bestiaryFamily("vesperwing", null), "elite"); assert.equal(bestiaryFamily("roofGargoyle", MONSTER_PACK.roofGargoyle), "roof");
  assert.equal(bestiaryFamily("nothing", null), "other");
  const fams = new Set(BESTIARY.families.map(([id]) => id));
  for (const id of PACK_KINDS) assert.ok(fams.has(bestiaryFamily(id, MONSTER_PACK[id])), id);
  // the list is the codex's met creatures and nothing else (no spoilers)
  assert.match(fn("bestiaryRecords"), /for\(const\[id,entry\]of Object\.entries\(CODEX\.creatures\)\)if\(met\[id\]\)rows\.push\(bestiaryRow\(/);
});

test("kill counts only where the save keeps them; otherwise slain without a number, or met", () => {
  const s: any = freshSave();
  s.worldBeasts = { crimsonTyrant: { slain: 2 } }; s.roomBeastSlain = { spinoRex: 4, wildStego: 0, caughtUp: 1 }; s.questingBeast = { slain: 1 }; s.stalker = { kills: 3 }; s.farArray = { listeners: 5 };
  assert.equal(bestiaryKills(s, "crimsonTyrant"), 2); assert.equal(bestiaryKills(s, "spinoRex"), 4); assert.equal(bestiaryKills(s, "wildStego"), 0);
  assert.equal(bestiaryKills(s, "questingBeast"), 1); assert.equal(bestiaryKills(s, "stalker"), 3); assert.equal(bestiaryKills(s, "listener"), 5); assert.equal(bestiaryKills(s, "riftLynx"), null);
  s.echoes = { owned: { riftLynx: true, crimsonTyrant: true }, equipped: [] };
  const tyrant = bestiaryRow(s, "crimsonTyrant", ["The Crimson Tyrant — The Fire That Wants the World", "A dragon."], { pack: MONSTER_PACK.crimsonTyrant, echo: ECHOES.crimsonTyrant || { name: "x", text: "y" } });
  assert.deepEqual([tyrant.name, tyrant.epithet, tyrant.family, tyrant.kills, tyrant.slain, tyrant.boss], ["The Crimson Tyrant", "The Fire That Wants the World", "world", 2, true, true]);
  assert.equal(bestiaryLine(tyrant), "Met · slain 2 · echo held"); assert.equal(bestiaryKillLine(tyrant), "Slain 2 times.");
  const lynx = bestiaryRow(s, "riftLynx", ["Rift Lynx — The Cat Between Steps", ""], { pack: MONSTER_PACK.riftLynx, echo: ECHOES.riftLynx });
  assert.equal(bestiaryLine(lynx), "Met · slain · echo held", "its Echo held: slain, with no number the save never kept"); assert.equal(bestiaryKillLine(lynx), "Slain.");
  const mite = bestiaryRow(s, "glassMite", ["Glass Mite", "A low crystal feeder."]);
  assert.equal(bestiaryLine(mite), "Met"); assert.equal(bestiaryKillLine(mite), "Met, not yet slain.");
  assert.equal(bestiaryKillLine({ ...tyrant, kills: 1 }), "Slain once.");
  assert.equal(bestiaryLine(bestiaryRow(s, "foundry:x", ["Lattice Hound", ""], { defeated: true, family: "foundry" })), "Met · slain");
});

test("chips and search: All / Major threats / Creatures / Slain / Not yet slain with counts; name and epithet, any case", () => {
  const rows = [
    { name: "The Crimson Tyrant", epithet: "The Fire That Wants the World", slain: true, boss: true, family: "world" },
    { name: "Rift Lynx", epithet: "The Cat Between Steps", slain: true, boss: false, family: "beast" },
    { name: "Glass Mite", epithet: "", slain: false, boss: false, family: "corridor" },
    { name: "Vesperwing", epithet: "The Ashen Meridian", slain: false, boss: true, family: "elite" },
  ] as any[];
  // the Bestiary's lore (deliberate edit, 2026-12-18): the major threats are a category of their own, and the chips follow it
  for (const r of rows) r.threat = r.family === "world";
  assert.deepEqual(bestiaryCounts(rows), { all: 4, threats: 1, creatures: 3, slain: 2, met: 2 });
  assert.deepEqual(BESTIARY.chips.map(([id]) => id), ["all", "threats", "creatures", "slain", "met"]);
  const names = (chip: string, q = "") => rows.filter((r) => bestiaryKeeps(r, chip, q)).map((r) => r.name);
  assert.deepEqual(names("all"), rows.map((r) => r.name)); assert.deepEqual(names("met"), ["Glass Mite", "Vesperwing"]);
  assert.deepEqual(names("slain"), ["The Crimson Tyrant", "Rift Lynx"]); assert.deepEqual(names("threats"), ["The Crimson Tyrant"]); assert.deepEqual(names("creatures"), ["Rift Lynx", "Glass Mite", "Vesperwing"]);
  assert.deepEqual(names("all", "  FIRE world "), ["The Crimson Tyrant"], "epithet words, any case"); assert.deepEqual(names("all", "between"), ["Rift Lynx"]);
  assert.deepEqual(names("met", "lynx"), []);
  assert.deepEqual(bestiaryGroups(rows).map((g) => g.id), ["world", "elite", "corridor", "beast"], "world beasts first, empty families left out");
  // chips and the search only hide and show rows built once; nothing is rebuilt as you type
  const page = fn("renderBestiary");
  assert.match(page, /search\.addEventListener\("input",\(\)=>\{bestiaryView\.query=search\.value;apply\(\)\}\);/);
  assert.match(page, /b\.hidden=!keep;/);
  assert.match(page, /search\.type="search";/); assert.match(phase5, /\.bestiary-search \{[^}]*min-height: var\(--tap\);/);
});

test("rows: two columns, one at large text; a 44 px portrait painted once as it scrolls into view, cropped to the creature", () => {
  assert.equal(BESTIARY.thumb, 44);
  assert.match(phase5, /\.bestiary-grid \{ display: grid; grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 12\.5rem\), 1fr\)\);/, "the column's floor is in rem, so Text scale 1.35 gives one column");
  assert.match(phase5, /dialog \.bestiary-row \{[^}]*min-height: calc\(44px \+ 12px\);/);
  const page = fn("renderBestiary");
  assert.match(page, /bestiaryObserver=typeof IntersectionObserver==="function"\?new IntersectionObserver\(/); assert.match(page, /bestiaryObserver\?\.unobserve\(q\.target\);/);
  assert.match(fn("openJournal"), /bestiaryObserver\?\.disconnect\(\);/, "a page change drops the last list's observer");
  const paint = fn("paintCreaturePortrait");
  assert.match(paint, /portraitScratch\|\|=Object\.assign\(document\.createElement\("canvas"\),\{width:S,height:S\}\)/, "one shared scratch canvas");
  assert.match(paint, /drawCreatureFigure\(x,id,S\/2\/tile-\.5,S\*\.6\/tile-\.82,tile,1200\)\|\|drawPackFigure\(x,id,tile,S\/2,S\*\.6,1200\)/);
  assert.match(paint, /for\(const tiles of \[6,12,24\]\)/, "a figure too big for the canvas (the Crimson Tyrant's legs) is drawn again smaller");
  assert.match(read("../src/renderer.ts"), /export function drawCreatureFigure\(ctx, kind, x, y, s, now = 0\)/);
  assert.match(read("../src/monster-render.ts"), /export function drawPackFigure\(ctx, kind, tile, cx, cy, now = 0\)/);
  for (const k of ["kingCobra", "machineQueen", "ankylo", "sunTitan"]) assert.match(read("../src/renderer.ts"), new RegExp(`${k}: draw\\w+`), `${k} draws with its own renderer (it painted blank through the pack)`);
  // the crop: the drawn pixels' box, square, padded, inside the canvas
  const W = 40, data = new Uint8ClampedArray(W * W * 4); for (let y = 10; y < 20; y++) for (let x = 6; x < 30; x++) data[(y * W + x) * 4 + 3] = 255;
  const c = portraitCrop({ data, width: W, height: W }, { step: 1, pad: 0 })!;
  assert.deepEqual([c.sx, c.sy, c.side, c.touches], [6, 3, 24, false]);
  assert.equal(portraitCrop({ data: new Uint8ClampedArray(W * W * 4), width: W, height: W }), null, "nothing drawn: null (a drawn ring and initial instead)");
  const edge = new Uint8ClampedArray(W * W * 4); for (let x = 0; x < W; x++) edge[(20 * W + x) * 4 + 3] = 255;
  assert.equal(portraitCrop({ data: edge, width: W, height: W }, { step: 1 })!.touches, true);
  assert.doesNotMatch(main.slice(main.indexOf("function frame("), main.indexOf("function frame(") + 8000), /paintCreaturePortrait|renderBestiary|bestiaryRecords/, "nothing of it per frame");
});

test("a creature's page: the painting enlarged, the kill line, the lore, moves and variants, its Echo with the way to set it", () => {
  const page = fn("renderCreaturePage");
  assert.match(page, /uiButton\("‹ Bestiary",/); assert.match(page, /paintCreaturePortrait\(art,r\.id,200,r\.name\)/);
  assert.match(page, /kill\.textContent=bestiaryKillLine\(r\)/); assert.match(page, /plain\.textContent=bestiaryPlainLine\(r\.lore,!!pack\)/); // the Bestiary's lore (deliberate edit): one plain line, the lore below it
  assert.match(page, /mh\.textContent="Moves"/); assert.match(page, /creatureVariants\(id,r\.name\)/);
  assert.match(page, /es\.textContent=r\.held\?"Held\. Set it in Menu → Arcanum → Echoes\.":"Not yet held\.";/);
  assert.match(page, /ctl\(uiButton\("Open Echoes",\(\)=>openEchoes\(\)\),"go"\)/);
  assert.match(fn("renderBestiary"), /b\.onclick=\(\)=>\{bestiaryView\.scroll=journal\.scrollTop;openJournal\(`world:bestiary:\$\{r\.id\}`\);journal\.scrollTop=0\};/);
});

test("Regions & places, Lore (with the Scene Theatre), the Map key (with the Glossary), the Chronicle", () => {
  const regions = fn("renderRegions");
  assert.match(regions, /const groups=atlasPlaces\(save\);/); assert.match(regions, /uiButton\("Show on the Atlas",\(\)=>\{openMap\(\);fitAtlas\(g\.bounds\)\}\)/);
  assert.match(regions, /d\.addEventListener\("toggle",\(\)=>\{if\(!d\.open\|\|d\.dataset\.built\)return;/, "a region's places are listed only when its fold opens");
  assert.match(regions, /renderCodexCards\(out,"places"\);renderCodexCards\(out,"features"\);/);
  const lore = fn("renderLore");
  assert.match(lore, /renderTome\(out\);/); assert.match(lore, /witnessedTheatreEntries\(\{stories:replayableScenes\(save\)\.map\(\(q\)=>q\.id\),sequences:\[\]\}\)/, "witnessed scenes only");
  assert.match(main, /openJournal\("world:lore:theatre"\)\}; \/\/ menus phase 5: back to Lore/);
  assert.match(fn("renderTome"), /uiButton\("What the Corridor Taught You",\(\)=>openJournal\("taught"\)\)/);
  const key = fn("renderMapKey");
  assert.match(key, /uiButton\("Glossary ›",/); assert.match(key, /renderCodexCards\(out,"rules"\);renderCodexCards\(out,"glossary"\);/);
  assert.match(fn("renderChronicle"), /chronicleLines\(save\)/); assert.match(fn("renderChronicle"), /Replay · \$\{storyMenuTitle\(scene\.id\)\}/);
  // Options → System keeps neither the Theatre nor the Glimpse previews
  const system = fn("renderSettings"), at = system.indexOf('if(category==="System")');
  assert.ok(at > 0); assert.doesNotMatch(system.slice(at).replace(/\/\/ Menus phase 5: the Scene Theatre moved[^\n]*/, ""), /Glimpse previews|GLIMPSE_ORDER|sceneTheatreRow|witnessedTheatreEntries/);
});

test("the Atlas: pan arrows behind Pan, the legend a closed fold with a way to the Map key, the Threat Sigil gone to Challenge", () => {
  const atlas = html.slice(html.indexOf('<dialog id="atlas">'), html.indexOf("</dialog>", html.indexOf('<dialog id="atlas">')));
  assert.match(atlas, /<button id="mapPanToggle" type="button" aria-label="Pan buttons" aria-expanded="false" aria-controls="mapPan">Pan<\/button/);
  assert.match(atlas, /<div id="mapPan" class="map-pan" role="group" aria-label="Pan the Atlas" hidden>(<button id="map[NSEW]" aria-label="Pan \w+">.<\/button>){4}<\/div>/);
  assert.match(atlas, /<details id="mapLegendFold" class="atlas-legend-fold"><summary>Map symbols<\/summary>\s*<div id="mapLegend"[^>]*><\/div>\s*<button id="mapKeyLink" type="button" class="map-key-link">Map key ›<\/button>/);
  assert.doesNotMatch(atlas, /<details id="mapLegendFold"[^>]* open/, "closed");
  assert.match(main, /b\.setAttribute\("aria-expanded", String\(!pan\.hidden\)\)/);
  assert.match(main, /\$\("#mapKeyLink"\)\.onclick = \(\) => \{ menuSound\("tick"\); openWorld\("key"\); \};/);
  assert.match(main, /if \(\$\("#mapLegendFold"\)\?\.open\) renderAtlasLegend\(\);/, "the legend is drawn when it opens");
  assert.ok(!main.includes('"mapThreat"') && !main.includes("#mapThreat"), "no Threat Sigil in the Atlas");
  const row = fn("threatSigilRow");
  assert.match(row, /const step=threatStep\(save\),max=threatMax\(save\),at=!!game\.threatSigilGlass\?\.\(\);/);
  assert.match(row, /down\.disabled=!at\|\|step<=0;up\.disabled=!at\|\|step>=max;/, "− and + only at a Wayglass, as before");
  assert.match(row, /const r=game\.setThreatSigil\(dir\);persist\(\);/);
  assert.match(fn("renderSettings"), /grid\.append\(threatSigilRow\(\)\); \/\/ menus phase 5: moved here from the Atlas/);
  assert.ok(!main.includes('"Gameplay"'), "there is no Gameplay tab");
});

test("Buy, Equip and Strengthen: one fixed width, lined up down the list", () => {
  assert.match(fn("fixedWidth"), /b\.classList\.add\("ctl-fixed"\);/);
  // menus tighten (deliberate edit): Strengthen keeps its fixed width; past the limit a note (forgeLimitNote) stands in its place
  for (const call of ['fixedWidth(ctl(uiButton("Buy 1"', 'fixedWidth(ctl(uiButton("Buy up to 5"', 'fixedWidth(ctl(uiButton("Buy", () => {', 'fixedWidth(ctl(uiButton("Equip", () => { equipSlung(i)', 'fixedWidth(ctl(uiButton("Equip", () => {\n        equipCarried(i)', "cost.eligible?fixedWidth(ctl(uiButton(upgradeLabel(cost),"]) assert.ok(main.includes(call), call);
  assert.match(phase5, /dialog button\.ctl-fixed \{ flex: 0 0 var\(--ctl-fixed-w\); box-sizing: border-box; width: var\(--ctl-fixed-w\);/);
  assert.match(phase5, /:root \{ --ctl-fixed-w: [\d.]+rem; \}/, "in rem, so it grows with Text scale");
});

test("the control system and the Proving Ground: 44 px targets, quiet, no motion; the laboratory unchanged", () => {
  assert.doesNotMatch(phase5, /min-height: (?:[0-3]?\d)px|animation|transition|text-shadow|drop-shadow|gradient/);
  assert.match(phase5, /dialog \.bestiary-chip \{/); assert.match(phase5, /dialog \.bestiary-chip\[aria-pressed="true"\] \{ color: var\(--ctl-gold-ink\); border-color: var\(--ctl-gold\);/);
  for (const f of ["../src/proving-ground.ts", "../src/proving-ground-mobile.ts"]) assert.doesNotMatch(read(f), /worldTabBar|renderBestiary|openWorld|world-tabs/, f);
  assert.doesNotMatch(pgHtml, /world-tabs|mapPanToggle|mapLegendFold/, "the laboratory page keeps its own Atlas markup");
  assert.match(main, /const bestiaryView=\{chip:"all",query:"",scroll:0\};/, "the filter is the session's, never the save");
  for (const f of ["../src/types.ts", "../src/persistence.ts"]) assert.doesNotMatch(read(f), /bestiary/i, f);
});
